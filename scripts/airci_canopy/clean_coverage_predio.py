#!/usr/bin/env python3
"""Afinar cobertura foliar: clip al predio + quitar pino / fuera de huerta.

Uso:
  python clean_coverage_predio.py \\
    --json .../airci-coverage-result.json \\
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

from shapely.geometry import Point, Polygon, mapping, shape
from shapely.ops import nearest_points, unary_union
from shapely.validation import make_valid

from franjas_engine import _as_polygon, _poly_from_latlng, _poly_to_latlng_dict


def _load_predio(path: Path):
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("type") == "FeatureCollection":
        geom = data["features"][0]["geometry"]
    elif data.get("type") == "Feature":
        geom = data["geometry"]
    else:
        geom = data
    g = make_valid(shape(geom))
    # ring as [lat, lng]
    if g.geom_type == "Polygon":
        coords = list(g.exterior.coords)
    else:
        raise SystemExit(f"Predio no es polígono: {g.geom_type}")
    ring = [(float(lat), float(lng)) for lng, lat in coords]
    return g, ring


def _to_wgs_poly(latlngs: list) -> Polygon | None:
    if not latlngs or len(latlngs) < 3:
        return None
    ring = [(float(p[1]), float(p[0])) for p in latlngs if isinstance(p, (list, tuple)) and len(p) >= 2]
    if len(ring) < 3:
        return None
    if ring[0] != ring[-1]:
        ring = ring + [ring[0]]
    try:
        poly = Polygon(ring)
    except Exception:
        return None
    return _as_polygon(poly)


def _dist_m_to_boundary(pt: Point, boundary, lat0: float) -> float:
    _p1, p2 = nearest_points(pt, boundary)
    m_lat = 111320.0
    m_lng = 111320.0 * math.cos(math.radians(lat0))
    return math.hypot((pt.y - p2.y) * m_lat, (pt.x - p2.x) * m_lng)


def main() -> int:
    ap = argparse.ArgumentParser(description="Clip cobertura al predio y quitar pino/fuera")
    ap.add_argument("--json", type=Path, required=True)
    ap.add_argument("--predio", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--height-m", type=float, default=4.0)
    # Pino Campo 1 (sur, ~457 m²) — override con --drop-id
    ap.add_argument("--drop-id", action="append", default=[])
    ap.add_argument(
        "--east-lng-cut",
        type=float,
        default=-103.67082,
        help="Quita blobs al este de este lng (cortina / fuera de huerta). 0 = off",
    )
    ap.add_argument(
        "--drop-south-large-m2",
        type=float,
        default=350.0,
        help="Quita polígonos grandes en el borde sur (pino). 0 = off",
    )
    ap.add_argument(
        "--south-lat-max",
        type=float,
        default=19.79355,
        help="Lat máxima para regla pino sur (centroide)",
    )
    args = ap.parse_args()

    json_path = args.json.expanduser().resolve()
    predio_path = args.predio.expanduser().resolve()
    out_dir = (args.out or json_path.parent).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    payload = json.loads(json_path.read_text(encoding="utf-8"))
    coverage = payload.get("coverage") or {}
    polys_in = list(coverage.get("polygons") or [])
    if not polys_in:
        raise SystemExit("Sin polygons de cobertura")

    predio_wgs, predio_ring = _load_predio(predio_path)
    lat0 = float(sum(p[0] for p in predio_ring) / len(predio_ring))
    lng0 = float(sum(p[1] for p in predio_ring) / len(predio_ring))
    predio_m = _poly_from_latlng(list(predio_ring), lat0, lng0)
    if predio_m is None:
        raise SystemExit("No pude proyectar predio")

    drop_ids = {str(x) for x in (args.drop_id or [])}
    # Default Campo 1: pino ya identificado
    if not drop_ids:
        drop_ids.add("franja-56")

    kept_m: list[Polygon] = []
    kept_meta: list[dict] = []
    removed = {"outside_predio": 0, "drop_id": 0, "east_cut": 0, "south_pine": 0, "tiny": 0}

    boundary = predio_wgs.exterior

    for p in polys_in:
        pid = str(p.get("id") or "")
        if pid and pid in drop_ids:
            removed["drop_id"] += 1
            continue

        wgs = _to_wgs_poly(p.get("latlngs") or [])
        if wgs is None or wgs.is_empty:
            removed["tiny"] += 1
            continue

        # Clip estricto al predio
        if not wgs.intersects(predio_wgs):
            removed["outside_predio"] += 1
            continue
        clipped = _as_polygon(wgs.intersection(predio_wgs))
        if clipped is None or clipped.is_empty:
            removed["outside_predio"] += 1
            continue

        cen = clipped.centroid
        # Cortina / fuera de huerta (este)
        if args.east_lng_cut != 0 and cen.x > args.east_lng_cut:
            # Solo si está cerca del borde (no cortar hileras internas por error)
            dist = _dist_m_to_boundary(cen, boundary, lat0)
            if dist < 30.0:
                removed["east_cut"] += 1
                continue

        # Pino / árbol grande no aguacate en borde sur
        area_guess = float(p.get("areaM2") or 0)
        if (
            args.drop_south_large_m2 > 0
            and cen.y <= args.south_lat_max
            and area_guess >= args.drop_south_large_m2
        ):
            removed["south_pine"] += 1
            continue

        # A metros locales para área
        ring_ll = [[lat, lng] for lng, lat in clipped.exterior.coords]
        pm = _poly_from_latlng(ring_ll, lat0, lng0)
        if pm is None or pm.area < 0.8:
            removed["tiny"] += 1
            continue
        kept_m.append(pm)
        kept_meta.append({"id": pid or f"franja-{len(kept_m)}"})

    # Re-empaquetar (union suave no: mantener piezas ya clipadas)
    out_polys = []
    total_m2 = 0.0
    for i, (pm, meta) in enumerate(zip(kept_m, kept_meta), start=1):
        d = _poly_to_latlng_dict(pm, lat0, lng0, meta["id"] or f"franja-{i}")
        if not d:
            continue
        out_polys.append(d)
        total_m2 += float(d["areaM2"] or 0)

    predio_m2 = float(predio_m.area)
    cover_pct = min(100.0, 100.0 * total_m2 / predio_m2) if predio_m2 > 0 else None
    bare_pct = (100.0 - cover_pct) if cover_pct is not None else None
    vol = total_m2 * float(args.height_m)
    predio_ha = predio_m2 / 10000.0

    stats = dict(payload.get("stats") or {})
    stats.update(
        {
            "coverPct": round(cover_pct, 3) if cover_pct is not None else None,
            "barePct": round(bare_pct, 3) if bare_pct is not None else None,
            "cultivationSurfaceM2": round(total_m2, 1),
            "canopyAreaM2": round(total_m2, 1),
            "canopyVolumeM3": round(vol, 1),
            "bareAreaM2": round(predio_m2 - total_m2, 1) if predio_m2 else None,
            "predioAreaHa": round(predio_ha, 4),
            "meanCanopyHeightM": float(args.height_m),
            "coverageMethod": "crown_foliar_union_v1_clean",
            "coverageClean": {
                "removed": removed,
                "polygonsIn": len(polys_in),
                "polygonsOut": len(out_polys),
                "eastLngCut": args.east_lng_cut,
                "dropIds": sorted(drop_ids),
            },
        }
    )

    new_coverage = {
        "method": "crown_foliar_union_v1_clean",
        "kind": coverage.get("kind") or "foliar_canopy",
        "coverPct": stats["coverPct"],
        "barePct": stats["barePct"],
        "cultivationSurfaceM2": stats["cultivationSurfaceM2"],
        "canopyVolumeM3": stats["canopyVolumeM3"],
        "meanCanopyHeightM": stats["meanCanopyHeightM"],
        "mergeGapM": coverage.get("mergeGapM"),
        "polygons": out_polys,
    }

    out_payload = dict(payload)
    out_payload["created_at"] = datetime.now(timezone.utc).isoformat()
    out_payload["mode"] = "coverage"
    out_payload["stats"] = stats
    out_payload["coverage"] = new_coverage
    out_payload["trees"] = []  # foco foliar
    out_payload["predio"] = {
        "path": str(predio_path),
        "vertices": len(predio_ring),
        "areaHa": stats["predioAreaHa"],
    }

    # Backup
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    bak = out_dir / f"airci-coverage-backup-{stamp}.json"
    if json_path.exists() and json_path.parent.resolve() == out_dir.resolve():
        shutil.copy2(json_path, bak)

    out_json = out_dir / "airci-coverage-result.json"
    out_json.write_text(json.dumps(out_payload, ensure_ascii=False), encoding="utf-8")

    # GeoJSON vista
    feats = []
    for p in out_polys:
        ring = [[lng, lat] for lat, lng in p["latlngs"]]
        if ring and ring[0] != ring[-1]:
            ring = ring + [ring[0]]
        feats.append(
            {
                "type": "Feature",
                "properties": {"id": p["id"], "areaM2": p["areaM2"]},
                "geometry": {"type": "Polygon", "coordinates": [ring]},
            }
        )
    gj = {"type": "FeatureCollection", "features": feats}
    (out_dir / "airci-coverage.geojson").write_text(
        json.dumps(gj, ensure_ascii=False), encoding="utf-8"
    )

    print("OK", out_json)
    print("coverPct", stats["coverPct"], "m2", stats["cultivationSurfaceM2"], "m3", stats["canopyVolumeM3"])
    print("polygons", len(polys_in), "→", len(out_polys), "removed", removed)
    if bak.exists():
        print("backup", bak)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
