#!/usr/bin/env python3
"""Relleno profesional de huecos locales de cobertura foliar.

Parte de la cobertura YA BUENA + lista coverage.gaps.
Solo SAM/DF dentro de esos claros (no soldar calle entre hileras).

Uso:
  python fill_local_gaps.py \\
    --coverage .../airci-coverage-result.json \\
    --crowns .../airci-canopy-result-light.json \\
    --tif .../ortho.tif \\
    --weights .../airci-campo1.pt \\
    --predio .../airci-predio.geojson
"""

from __future__ import annotations

import argparse
import json
import math
import shutil
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np
import rasterio
from shapely.geometry import Point, Polygon, shape
from shapely.ops import unary_union
from shapely.validation import make_valid

from build_coverage_gaps import build_gaps
from deepforest_engine import _px_to_wgs84
from fill_gaps import (
    _box_overlap_frac,
    _build_occupied_mask,
    _detect_boxes,
    _point_in_predio,
    _wgs84_to_px,
)
from franjas_engine import _as_polygon, _poly_from_latlng, _poly_to_latlng_dict
from refine_layer import _load_predio_ring
from sam_contour import contour_from_sam_box, load_sam


def _to_wgs_poly(latlngs: list) -> Polygon | None:
    if not latlngs or len(latlngs) < 3:
        return None
    ring = [(float(p[1]), float(p[0])) for p in latlngs if isinstance(p, (list, tuple)) and len(p) >= 2]
    if len(ring) < 3:
        return None
    if ring[0] != ring[-1]:
        ring = ring + [ring[0]]
    try:
        return _as_polygon(Polygon(ring))
    except Exception:
        return None


def main() -> int:
    ap = argparse.ArgumentParser(description="Rellenar huecos locales de cobertura")
    ap.add_argument("--coverage", type=Path, required=True)
    ap.add_argument("--crowns", type=Path, required=True)
    ap.add_argument("--tif", type=Path, required=True)
    ap.add_argument("--weights", type=Path, required=True)
    ap.add_argument("--predio", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--merge-gap-m", type=float, default=0.85)
    ap.add_argument("--min-gap-m2", type=float, default=12.0)
    ap.add_argument("--max-gaps", type=int, default=80)
    ap.add_argument("--score-thresh", type=float, default=0.07)
    ap.add_argument("--height-m", type=float, default=4.0)
    ap.add_argument("--east-lng-cut", type=float, default=-103.67082)
    args = ap.parse_args()

    cov_path = args.coverage.expanduser().resolve()
    crowns_path = args.crowns.expanduser().resolve()
    tif = args.tif.expanduser().resolve()
    weights = args.weights.expanduser().resolve()
    predio_path = args.predio.expanduser().resolve()
    out_dir = (args.out or cov_path.parent).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    cov_payload = json.loads(cov_path.read_text(encoding="utf-8"))
    crowns_payload = json.loads(crowns_path.read_text(encoding="utf-8"))
    trees = list(crowns_payload.get("trees") or [])
    coverage = cov_payload.get("coverage") or {}
    polys = list(coverage.get("polygons") or [])
    gaps = [
        g
        for g in (coverage.get("gaps") or [])
        if float(g.get("areaM2") or 0) >= float(args.min_gap_m2)
    ]
    gaps = sorted(gaps, key=lambda g: -float(g.get("areaM2") or 0))[: int(args.max_gaps)]
    predio_ring = _load_predio_ring(predio_path)
    if not predio_ring or not polys:
        print("Falta predio o polígonos de cobertura")
        return 1

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    bak = out_dir / f"airci-coverage-backup-prefill-{stamp}.json"
    shutil.copy2(cov_path, bak)
    print(f"Backup {bak.name}", flush=True)
    print(f"Cobertura base: {len(polys)} polys · huecos objetivo: {len(gaps)}", flush=True)

    lat0 = float(np.mean([c[0] for c in predio_ring]))
    lng0 = float(np.mean([c[1] for c in predio_ring]))
    predio_m = _poly_from_latlng(list(predio_ring), lat0, lng0)
    cover_m = []
    for p in polys:
        pm = _poly_from_latlng(p.get("latlngs") or [], lat0, lng0)
        if pm is not None and pm.area >= 0.8:
            cover_m.append(pm)
    cover_u = unary_union(cover_m) if cover_m else None

    gap_polys_m = []
    gap_polys_wgs = []
    for g in gaps:
        gm = _poly_from_latlng(g.get("latlngs") or [], lat0, lng0)
        gw = _to_wgs_poly(g.get("latlngs") or [])
        if gm is not None and gw is not None:
            gap_polys_m.append(gm)
            gap_polys_wgs.append(gw)
    if not gap_polys_wgs:
        print("Sin huecos geométricos válidos")
        return 1
    gaps_u_wgs = unary_union(gap_polys_wgs)

    print("DeepForest (cajas)…", flush=True)
    boxes, gsd_m = _detect_boxes(str(tif), str(weights), score_thresh=float(args.score_thresh))
    print(f"Cajas DF: {len(boxes)}", flush=True)

    gap_added = 0
    with rasterio.open(tif) as dataset:
        occ, scale = _build_occupied_mask(dataset, trees, dilate_px=5)
        # también marcar cobertura actual como ocupada
        for p in polys:
            pts = _wgs84_to_px(dataset, p.get("latlngs") or [])
            if len(pts) >= 3:
                arr = np.array(
                    [[int(round(x / scale)), int(round(y / scale))] for x, y in pts],
                    dtype=np.int32,
                )
                cv2.fillPoly(occ, [arr], 255)

        # Cajas cuyo centro cae en un hueco local
        cand = []
        for box in boxes:
            cx = (box["xmin"] + box["xmax"]) * 0.5
            cy = (box["ymin"] + box["ymax"]) * 0.5
            centers = _px_to_wgs84(dataset, [(cx, cy)])
            if not centers:
                continue
            lat, lng = centers[0]
            if not _point_in_predio(lat, lng, predio_ring):
                continue
            if not gaps_u_wgs.contains(Point(lng, lat)) and gaps_u_wgs.distance(Point(lng, lat)) > 1e-5:
                # ~1.2 m en grados aprox
                m_lat = 111320.0
                m_lng = 111320.0 * math.cos(math.radians(lat0))
                # distancia en m
                # shapely distance en grados — convertir burdo
                d_deg = gaps_u_wgs.distance(Point(lng, lat))
                d_m = d_deg * ((m_lat + m_lng) * 0.5)
                if d_m > 1.5:
                    continue
            if gsd_m and gsd_m > 0:
                diam = 0.5 * ((box["xmax"] - box["xmin"]) + (box["ymax"] - box["ymin"])) * gsd_m
                if diam < 0.9 or diam > 11.0:
                    continue
            if _box_overlap_frac(occ, scale, box) > 0.32:
                continue
            cand.append(box)

        print(f"Cajas en huecos locales: {len(cand)}", flush=True)
        if not cand:
            print("Nada que rellenar con DF en huecos.")
        else:
            print("SAM en huecos…", flush=True)
            sam = load_sam("mobile_sam.pt")
            for i, box in enumerate(cand):
                if i % 15 == 0:
                    print(f"[SAM huecos] {i}/{len(cand)} +{gap_added}", flush=True)
                refined = contour_from_sam_box(
                    dataset,
                    box["xmin"],
                    box["ymin"],
                    box["xmax"],
                    box["ymax"],
                    model=sam,
                )
                if refined is None:
                    continue
                ring_px, _area_px = refined
                polygon = _px_to_wgs84(
                    dataset,
                    ring_px[:-1] if len(ring_px) > 3 and ring_px[0] == ring_px[-1] else ring_px,
                )
                poly_m = _poly_from_latlng(polygon, lat0, lng0)
                if poly_m is None or poly_m.area < 1.2:
                    continue
                # debe tocar un hueco (hoja faltante), no inventar en calle abierta
                try:
                    hit = False
                    for gm in gap_polys_m:
                        if poly_m.intersects(gm) and poly_m.intersection(gm).area / poly_m.area >= 0.18:
                            hit = True
                            break
                    if not hit:
                        continue
                    if cover_u is not None and not cover_u.is_empty:
                        if poly_m.intersection(cover_u).area / poly_m.area > 0.55:
                            continue
                except Exception:
                    continue
                # cortina este
                cen = poly_m.centroid
                # centroid in local m → approx lng via reverse
                # better from polygon latlng
                clat = float(np.mean([p[0] for p in polygon]))
                clng = float(np.mean([p[1] for p in polygon]))
                if args.east_lng_cut and clng > float(args.east_lng_cut):
                    continue

                cover_m.append(poly_m)
                cover_u = unary_union(cover_m)
                gap_added += 1
                pts = _wgs84_to_px(dataset, polygon)
                if len(pts) >= 3:
                    arr = np.array(
                        [[int(round(x / scale)), int(round(y / scale))] for x, y in pts],
                        dtype=np.int32,
                    )
                    cv2.fillPoly(occ, [arr], 255)

    print(f"Parches foliares añadidos: {gap_added}", flush=True)

    # Unión pura de base + parches (NO morph-close: evita soldar calles)
    gap = float(args.merge_gap_m)
    final_geom = unary_union(cover_m)
    if predio_m is not None:
        final_geom = final_geom.intersection(predio_m)

    parts = []
    if final_geom.geom_type == "Polygon":
        parts = [final_geom]
    elif final_geom.geom_type == "MultiPolygon":
        parts = [g for g in final_geom.geoms if g.area > 2.0]
    else:
        p = _as_polygon(final_geom)
        parts = [p] if p is not None and p.area > 2.0 else []

    # filtro este
    predio_wgs = make_valid(
        shape(json.loads(predio_path.read_text())["features"][0]["geometry"])
    )
    out_polys = []
    total_m2 = 0.0
    dropped_east = 0
    for i, part in enumerate(parts, start=1):
        sub = list(part.geoms) if part.geom_type == "MultiPolygon" else [part]
        for j, g in enumerate(sub, start=1):
            g = _as_polygon(g)
            if g is None or g.area < 2.0:
                continue
            d = _poly_to_latlng_dict(g, lat0, lng0, f"franja-{i}-{j}")
            if not d:
                continue
            # centroide WGS
            ring = d["latlngs"]
            clat = sum(p[0] for p in ring) / len(ring)
            clng = sum(p[1] for p in ring) / len(ring)
            if args.east_lng_cut and clng > float(args.east_lng_cut):
                # cerca del borde este
                from shapely.ops import nearest_points

                pt = Point(clng, clat)
                if predio_wgs.exterior.distance(pt) < 0.00025:  # ~25 m burdo
                    dropped_east += 1
                    continue
            total_m2 += float(d["areaM2"])
            out_polys.append(d)

    predio_m2 = float(predio_m.area) if predio_m is not None else None
    cover_pct = min(100.0, 100.0 * total_m2 / predio_m2) if predio_m2 else None
    bare_pct = (100.0 - cover_pct) if cover_pct is not None else None
    height = float(args.height_m)
    vol = total_m2 * height
    predio_ha = predio_m2 / 10000.0 if predio_m2 else None

    # Huecos restantes
    new_gaps = build_gaps(out_polys, list(predio_ring), min_m2=8.0, max_m2=900.0)
    gaps_total = sum(float(g.get("areaM2") or 0) for g in new_gaps)

    stats = {
        "coverPct": round(cover_pct, 3) if cover_pct is not None else None,
        "barePct": round(bare_pct, 3) if bare_pct is not None else None,
        "cultivationSurfaceM2": round(total_m2, 1),
        "canopyAreaM2": round(total_m2, 1),
        "canopyVolumeM3": round(vol, 1),
        "bareAreaM2": round(predio_m2 - total_m2, 1) if predio_m2 else None,
        "meanCanopyHeightM": height,
        "predioAreaHa": round(predio_ha, 4) if predio_ha is not None else None,
        "coverageMethod": "crown_foliar_fill_local_v1",
        "mergeGapM": gap,
        "gapPatchesAdded": gap_added,
        "gapsCount": len(new_gaps),
        "gapsTotalM2": round(gaps_total, 1),
        "gapsTopM2": [round(float(g["areaM2"]), 1) for g in new_gaps[:10]],
        "count": None,
        "source": "cursor_fill_local_gaps",
    }

    coverage_out = {
        "method": stats["coverageMethod"],
        "kind": "foliar_canopy",
        "coverPct": stats["coverPct"],
        "barePct": stats["barePct"],
        "cultivationSurfaceM2": stats["cultivationSurfaceM2"],
        "canopyVolumeM3": stats["canopyVolumeM3"],
        "meanCanopyHeightM": height,
        "mergeGapM": gap,
        "polygons": out_polys,
        "gaps": new_gaps,
        "gapsCount": len(new_gaps),
        "gapsTotalM2": round(gaps_total, 1),
        "gapsMethod": "footprint_inner_v1",
        "gapPatchesAdded": gap_added,
    }

    out_payload = {
        "format": "airci_cursor_result_v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": "cursor_fill_local_gaps",
        "mode": "coverage",
        "ortho": cov_payload.get("ortho") or {"path": str(tif), "filename": tif.name},
        "predio": {
            "path": str(predio_path),
            "vertices": len(predio_ring),
            "areaHa": stats["predioAreaHa"],
        },
        "stats": stats,
        "trees": [],
        "coverage": coverage_out,
        "fill": {
            "backup": str(bak),
            "gapPatchesAdded": gap_added,
            "droppedEast": dropped_east,
            "targetGaps": len(gaps),
            "note": "Relleno solo en huecos locales; merge 0.85 m; sin soldar calles",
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
                "properties": {"id": p["id"], "areaM2": p["areaM2"], "kind": "coverage"},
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
                "gapPatchesAdded": gap_added,
                "gapsLeft": len(new_gaps),
                "gapsLeftM2": round(gaps_total, 1),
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
