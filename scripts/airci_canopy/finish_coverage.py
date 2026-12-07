#!/usr/bin/env python3
"""Terminar cobertura foliar con UN criterio (sin jalones eternos).

Por cada copa ya delimitada (DF+SAM):
  - Dentro del contorno, quedarse con hoja (quita sombra/piso).
  - Si el recorte destruye la copa (>45% de pérdida), se conserva el original.
Luego: unión pura ∩ predio → KPI. Sin morph-close, sin soldar calles.

Uso:
  python finish_coverage.py \\
    --crowns .../airci-canopy-result-light.json \\
    --tif .../ortho.tif \\
    --predio .../airci-predio.geojson \\
    --out .../salida
"""

from __future__ import annotations

import argparse
import json
import math
import shutil
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from shapely.geometry import Point, shape
from shapely.ops import unary_union
from shapely.validation import make_valid

from franjas_engine import (
    _as_polygon,
    _poly_from_latlng,
    _poly_to_latlng_dict,
    _smooth_poly,
    filter_soil_crowns,
    resolve_crown_overlaps,
    scrub_franja_soil,
)
from refine_layer import _load_predio_ring


def main() -> int:
    ap = argparse.ArgumentParser(description="Terminar cobertura foliar (recorte intra-copa)")
    ap.add_argument("--crowns", type=Path, required=True)
    ap.add_argument("--tif", type=Path, required=True)
    ap.add_argument("--predio", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--height-m", type=float, default=4.0)
    ap.add_argument("--min-keep-frac", type=float, default=0.78, help="Si scrub deja menos, conserva original")
    ap.add_argument(
        "--merge-gap-m",
        type=float,
        default=0.85,
        help="Puente corto entre copas que sí se tocan (igual que baseline buena)",
    )
    ap.add_argument("--east-lng-cut", type=float, default=-103.67082)
    args = ap.parse_args()

    crowns_path = args.crowns.expanduser().resolve()
    tif = args.tif.expanduser().resolve()
    predio_path = args.predio.expanduser().resolve()
    out_dir = (args.out or crowns_path.parent).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    payload = json.loads(crowns_path.read_text(encoding="utf-8"))
    trees = list(payload.get("trees") or [])
    predio_ring = _load_predio_ring(predio_path)
    if not trees or not predio_ring:
        print("Faltan copas o predio")
        return 1

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    # Backup de cobertura oficial si existe
    cov_prev = out_dir / "airci-coverage-result.json"
    if cov_prev.exists():
        shutil.copy2(cov_prev, out_dir / f"airci-coverage-backup-prefinish-{stamp}.json")

    lat0 = float(np.mean([c[0] for c in predio_ring]))
    lng0 = float(np.mean([c[1] for c in predio_ring]))
    predio_m = _poly_from_latlng(list(predio_ring), lat0, lng0)
    predio_wgs = make_valid(shape(json.loads(predio_path.read_text())["features"][0]["geometry"]))

    # Polígonos de copa
    crown_polys = []
    scores = []
    for t in trees:
        ring = t.get("latlngs") or []
        if len(ring) < 3:
            continue
        p = _poly_from_latlng(ring, lat0, lng0)
        if p is None or p.area < 0.8:
            continue
        crown_polys.append(p)
        scores.append(float(t.get("confidence") or t.get("areaM2") or 1.0))

    print(f"Copas entrada: {len(crown_polys)}", flush=True)
    crown_polys = resolve_crown_overlaps(crown_polys, scores)
    crown_polys, dropped_soil = filter_soil_crowns(
        crown_polys, str(tif), lat0, lng0, max_soil_frac=0.72
    )
    print(f"Tras overlaps/suelo: {len(crown_polys)} (drop suelo={dropped_soil})", flush=True)

    refined = []
    kept_orig = 0
    scrubbed_n = 0
    for i, poly in enumerate(crown_polys):
        if i % 100 == 0:
            print(f"[scrub] {i}/{len(crown_polys)} ok={scrubbed_n} keep_orig={kept_orig}", flush=True)
        area0 = float(poly.area)
        scrubbed = scrub_franja_soil(poly, str(tif), lat0, lng0)
        if scrubbed is None or scrubbed.is_empty:
            refined.append(poly)
            kept_orig += 1
            continue
        if float(scrubbed.area) < float(args.min_keep_frac) * area0:
            # Freno: no destruir la copa
            refined.append(poly)
            kept_orig += 1
            continue
        refined.append(scrubbed)
        scrubbed_n += 1

    print(f"Scrub aplicado: {scrubbed_n} · conservadas original: {kept_orig}", flush=True)

    # Unión + puente corto anclado al dosel (mismo criterio que baseline ~0.85 m)
    # No morph agresivo: buffer pequeño ∩ núcleo de copas.
    gap = float(args.merge_gap_m)
    crown_u = unary_union(refined)
    if gap > 0:
        closed = crown_u.buffer(gap * 0.45).buffer(-gap * 0.30)
        if closed.is_empty:
            closed = crown_u
        core = crown_u.buffer(0.25)
        merged = closed.intersection(core)
        if merged.is_empty:
            merged = crown_u
    else:
        merged = crown_u
    if predio_m is not None:
        merged = merged.intersection(predio_m)

    parts = []
    if merged.geom_type == "Polygon":
        parts = [merged]
    elif merged.geom_type == "MultiPolygon":
        parts = [g for g in merged.geoms if g.area > 2.0]
    else:
        p = _as_polygon(merged)
        if p is not None and p.area > 2.0:
            parts = [p]

    east_cut = float(args.east_lng_cut)
    out_polys = []
    total_m2 = 0.0
    idx = 0
    for part in parts:
        sub = list(part.geoms) if part.geom_type == "MultiPolygon" else [part]
        for g in sub:
            g = _as_polygon(g)
            if g is None or g.area < 2.0:
                continue
            g = _smooth_poly(g, round_m=0.12, simplify_m=0.07) or g
            idx += 1
            d = _poly_to_latlng_dict(g, lat0, lng0, f"franja-{idx}")
            if not d:
                continue
            ring = d["latlngs"]
            clat = sum(p[0] for p in ring) / len(ring)
            clng = sum(p[1] for p in ring) / len(ring)
            # Cortina este
            if east_cut and clng > east_cut:
                pt = Point(clng, clat)
                m_lng = 111320.0 * math.cos(math.radians(lat0))
                if predio_wgs.exterior.distance(pt) < (30.0 / m_lng):
                    continue
            total_m2 += float(d["areaM2"])
            out_polys.append(d)

    predio_m2 = float(predio_m.area) if predio_m is not None else None
    cover_pct = min(100.0, 100.0 * total_m2 / predio_m2) if predio_m2 else None
    bare_pct = (100.0 - cover_pct) if cover_pct is not None else None
    height = float(args.height_m)
    vol = total_m2 * height
    predio_ha = predio_m2 / 10000.0 if predio_m2 else None

    stats = {
        "coverPct": round(cover_pct, 3) if cover_pct is not None else None,
        "barePct": round(bare_pct, 3) if bare_pct is not None else None,
        "cultivationSurfaceM2": round(total_m2, 1),
        "canopyAreaM2": round(total_m2, 1),
        "canopyVolumeM3": round(vol, 1),
        "bareAreaM2": round(predio_m2 - total_m2, 1) if predio_m2 else None,
        "meanCanopyHeightM": height,
        "predioAreaHa": round(predio_ha, 4) if predio_ha is not None else None,
        "coverageMethod": "crown_scrub_union_v1",
        "mergeGapM": float(args.merge_gap_m),
        "crownCountUsed": len(refined),
        "crownsScrubbed": scrubbed_n,
        "crownsKeptOriginal": kept_orig,
        "crownsDroppedSoil": dropped_soil,
        "count": None,
        "source": "cursor_finish_coverage",
    }

    coverage = {
        "method": stats["coverageMethod"],
        "kind": "foliar_canopy",
        "coverPct": stats["coverPct"],
        "barePct": stats["barePct"],
        "cultivationSurfaceM2": stats["cultivationSurfaceM2"],
        "canopyVolumeM3": stats["canopyVolumeM3"],
        "meanCanopyHeightM": height,
        "mergeGapM": float(args.merge_gap_m),
        "polygons": out_polys,
        "note": "Recorte hoja vs sombra/piso DENTRO de cada copa; puente 0.85 m anclado",
    }

    out_payload = {
        "format": "airci_cursor_result_v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": "cursor_finish_coverage",
        "mode": "coverage",
        "ortho": payload.get("ortho") or {"path": str(tif), "filename": tif.name},
        "predio": {
            "path": str(predio_path),
            "vertices": len(predio_ring),
            "areaHa": stats["predioAreaHa"],
        },
        "stats": stats,
        "trees": [],
        "coverage": coverage,
        "finish": {
            "crownsScrubbed": scrubbed_n,
            "crownsKeptOriginal": kept_orig,
            "minKeepFrac": float(args.min_keep_frac),
            "criterion": "AIRCI-COBERTURA-CRITERIO.md · scrub intra-copa · unión pura",
        },
    }

    out_json = out_dir / "airci-coverage-result.json"
    out_json.write_text(json.dumps(out_payload, ensure_ascii=False), encoding="utf-8")

    feats = []
    for p in out_polys:
        ring = [[lng, lat] for lat, lng in p["latlngs"]]
        if ring and ring[0] != ring[-1]:
            ring.append(ring[0])
        feats.append(
            {
                "type": "Feature",
                "properties": {"id": p["id"], "areaM2": p["areaM2"]},
                "geometry": {"type": "Polygon", "coordinates": [ring]},
            }
        )
    (out_dir / "airci-coverage.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": feats}, ensure_ascii=False),
        encoding="utf-8",
    )

    print(
        json.dumps(
            {
                "coverPct": stats["coverPct"],
                "m2": stats["cultivationSurfaceM2"],
                "m3": stats["canopyVolumeM3"],
                "polygons": len(out_polys),
                "scrubbed": scrubbed_n,
                "keptOriginal": kept_orig,
                "json": str(out_json),
            },
            indent=2,
            ensure_ascii=False,
        ),
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
