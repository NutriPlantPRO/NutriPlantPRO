#!/usr/bin/env python3
"""Cobertura de cultivo a partir de la capa YA BUENA (sin empezar de cero).

1) Une las copas actuales en dosel/franjas (puente un poco más generoso).
2) Busca huecos foliares (DF+SAM) y los suma SOLO a la cobertura (no KPI de conteo).
3) Exporta JSON modo coverage para Import Cursor.

Uso:
  python expand_coverage.py \\
    --json .../airci-canopy-result-light.json \\
    --tif .../ortho.tif \\
    --weights .../airci-campo1.pt \\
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
import rasterio
from shapely.geometry import Polygon
from shapely.ops import unary_union

from fill_gaps import (
    _box_overlap_frac,
    _build_occupied_mask,
    _detect_boxes,
    _point_in_predio,
    _wgs84_to_px,
)
from franjas_engine import (
    _as_polygon,
    _poly_from_latlng,
    _poly_to_latlng_dict,
    build_franjas_from_crowns,
)
from refine_layer import _load_predio_ring
from deepforest_engine import _px_to_wgs84
from sam_contour import contour_from_sam_box, load_sam


def _poly_dict(latlngs: list, area_m2: float | None, pid: str) -> dict:
    return {
        "id": pid,
        "latlngs": latlngs,
        "areaM2": round(area_m2, 2) if area_m2 is not None else None,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="Expandir cobertura desde capa existente")
    ap.add_argument("--json", type=Path, required=True)
    ap.add_argument("--tif", type=Path, required=True)
    ap.add_argument("--weights", type=Path, required=True)
    ap.add_argument("--predio", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--merge-gap-m", type=float, default=1.35)
    ap.add_argument("--score-thresh", type=float, default=0.08)
    ap.add_argument("--max-occupied", type=float, default=0.28)
    ap.add_argument("--skip-gaps", action="store_true")
    ap.add_argument("--height-m", type=float, default=4.0)
    args = ap.parse_args()

    json_path = args.json.expanduser().resolve()
    tif = args.tif.expanduser().resolve()
    weights = args.weights.expanduser().resolve()
    predio_path = args.predio.expanduser().resolve()
    out_dir = (args.out or json_path.parent).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    payload = json.loads(json_path.read_text(encoding="utf-8"))
    trees = list(payload.get("trees") or [])
    predio_ring = _load_predio_ring(predio_path)
    if not trees:
        print("Sin copas base")
        return 1
    if not predio_ring:
        print("Sin predio")
        return 1

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup = out_dir / f"airci-coverage-backup-{stamp}.json"
    shutil.copy2(json_path, backup)
    print(f"Base: {len(trees)} copas · backup {backup.name}", flush=True)

    print(f"Franjas desde copas (merge_gap={args.merge_gap_m} m)…", flush=True)
    fr = build_franjas_from_crowns(
        trees,
        predio_ring,
        merge_gap_m=float(args.merge_gap_m),
        mean_canopy_height_m=float(args.height_m),
        ortho_path=str(tif),
    )
    if not fr.get("ok"):
        print("Franjas fallaron:", fr.get("error"))
        return 1
    print(
        f"Dosel base: cover={fr['coverPct']:.2f}% · {fr['cultivationSurfaceM2']:.0f} m² · "
        f"franjas={fr['franjaCount']}",
        flush=True,
    )

    # Marco métrico local (igual que franjas): buffers en METROS, no en grados.
    lat0 = float(np.mean([c[0] for c in predio_ring]))
    lng0 = float(np.mean([c[1] for c in predio_ring]))
    cover_polys_m = []
    for p in fr.get("polygons") or []:
        poly = _poly_from_latlng(p.get("latlngs") or [], lat0, lng0)
        if poly is not None:
            cover_polys_m.append(poly)

    gap_added = 0
    if not args.skip_gaps:
        print("Buscando huecos foliares (DF + SAM → solo cobertura)…", flush=True)
        boxes, gsd_m = _detect_boxes(str(tif), str(weights), score_thresh=float(args.score_thresh))
        print(f"Cajas DF: {len(boxes)}", flush=True)
        with rasterio.open(tif) as dataset:
            import cv2

            occ, scale = _build_occupied_mask(dataset, trees, dilate_px=6)
            for p in fr.get("polygons") or []:
                pts = _wgs84_to_px(dataset, p.get("latlngs") or [])
                if len(pts) >= 3:
                    arr = np.array(
                        [[int(round(x / scale)), int(round(y / scale))] for x, y in pts],
                        dtype=np.int32,
                    )
                    cv2.fillPoly(occ, [arr], 255)

            gap_boxes = []
            for box in boxes:
                frac = _box_overlap_frac(occ, scale, box)
                if frac > float(args.max_occupied):
                    continue
                cx = (box["xmin"] + box["xmax"]) * 0.5
                cy = (box["ymin"] + box["ymax"]) * 0.5
                centers = _px_to_wgs84(dataset, [(cx, cy)])
                if not centers:
                    continue
                lat, lng = centers[0]
                if not _point_in_predio(lat, lng, predio_ring):
                    continue
                if gsd_m and gsd_m > 0:
                    diam = 0.5 * ((box["xmax"] - box["xmin"]) + (box["ymax"] - box["ymin"])) * gsd_m
                    if diam < 1.0 or diam > 12.0:
                        continue
                gap_boxes.append(box)

            print(f"Huecos foliares: {len(gap_boxes)}", flush=True)
            cover_union_m = unary_union(cover_polys_m) if cover_polys_m else None
            if gap_boxes:
                sam = load_sam("mobile_sam.pt")
                for i, box in enumerate(gap_boxes):
                    if i % 25 == 0:
                        print(f"[SAM cobertura] {i}/{len(gap_boxes)} +{gap_added}", flush=True)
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
                        ring_px[:-1]
                        if len(ring_px) > 3 and ring_px[0] == ring_px[-1]
                        else ring_px,
                    )
                    poly_m = _poly_from_latlng(polygon, lat0, lng0)
                    if poly_m is None or poly_m.area < 1.5:
                        continue
                    try:
                        if cover_union_m is not None and not cover_union_m.is_empty:
                            if poly_m.intersection(cover_union_m).area / poly_m.area > 0.55:
                                continue
                    except Exception:
                        pass
                    cover_polys_m.append(poly_m)
                    gap_added += 1
                    cover_union_m = unary_union(cover_polys_m)
                    pts = _wgs84_to_px(dataset, polygon)
                    if len(pts) >= 3:
                        arr = np.array(
                            [[int(round(x / scale)), int(round(y / scale))] for x, y in pts],
                            dtype=np.int32,
                        )
                        cv2.fillPoly(occ, [arr], 255)

    print(f"Parches foliares añadidos a cobertura: {gap_added}", flush=True)

    if not cover_polys_m:
        print("Sin geometría de cobertura")
        return 1

    merged = unary_union(cover_polys_m)
    gap = float(args.merge_gap_m)
    # Cierre corto EN METROS (no grados)
    closed = merged.buffer(gap * 0.35).buffer(-gap * 0.22)
    if closed.is_empty:
        closed = merged
    core = merged.buffer(0.55)
    final_geom = closed.intersection(core)
    if final_geom.is_empty:
        final_geom = merged

    predio_poly = _poly_from_latlng(list(predio_ring), lat0, lng0)
    if predio_poly is not None:
        final_geom = final_geom.intersection(predio_poly)

    parts = []
    if final_geom.geom_type == "Polygon":
        parts = [final_geom]
    elif final_geom.geom_type == "MultiPolygon":
        parts = [g for g in final_geom.geoms if g.area > 2.0]
    else:
        p = _as_polygon(final_geom)
        parts = [p] if p is not None and p.area > 2.0 else []

    polygons_out = []
    total_m2 = 0.0
    for i, part in enumerate(parts, start=1):
        if part is None or part.is_empty:
            continue
        if part.geom_type == "MultiPolygon":
            sub = list(part.geoms)
        else:
            sub = [part]
        for j, g in enumerate(sub, start=1):
            g = _as_polygon(g)
            if g is None or g.area < 2.0:
                continue
            d = _poly_to_latlng_dict(g, lat0, lng0, f"cover-{i}-{j}")
            if not d:
                continue
            total_m2 += float(d["areaM2"])
            polygons_out.append(
                _poly_dict(d["latlngs"], float(d["areaM2"]), f"cover-{i}-{j}")
            )

    predio_m2 = float(predio_poly.area) if predio_poly is not None else None
    if predio_m2 and predio_m2 > 0:
        cover_pct = min(100.0, 100.0 * total_m2 / predio_m2)
        bare_pct = max(0.0, 100.0 - cover_pct)
        predio_ha = predio_m2 / 10000.0
    else:
        cover_pct = bare_pct = predio_ha = None

    height = float(args.height_m)
    volume = total_m2 * height

    stats = {
        "coverPct": round(cover_pct, 3) if cover_pct is not None else None,
        "barePct": round(bare_pct, 3) if bare_pct is not None else None,
        "cultivationSurfaceM2": round(total_m2, 1),
        "canopyAreaM2": round(total_m2, 1),
        "canopyVolumeM3": round(volume, 1),
        "meanCanopyHeightM": height,
        "predioAreaHa": round(predio_ha, 4) if predio_ha is not None else None,
        "polygonCount": len(polygons_out),
        "coverageMethod": "crowns_plus_gap_foliar_v1",
        "baseCrowns": len(trees),
        "gapPatchesAdded": gap_added,
        "mergeGapM": float(args.merge_gap_m),
        "source": "cursor_expand_coverage",
        # conteo no es el KPI
        "count": None,
        "resultTrees": 0,
    }

    coverage_payload = {
        "method": stats["coverageMethod"],
        "kind": "cultivo_cobertura",
        "coverPct": stats["coverPct"],
        "barePct": stats["barePct"],
        "cultivationSurfaceM2": stats["cultivationSurfaceM2"],
        "canopyVolumeM3": stats["canopyVolumeM3"],
        "meanCanopyHeightM": height,
        "mergeGapM": float(args.merge_gap_m),
        "polygons": polygons_out,
    }

    out_payload = {
        "format": "airci_cursor_result_v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": "cursor_expand_coverage",
        "mode": "coverage",
        "ortho": payload.get("ortho") or {"path": str(tif), "filename": tif.name},
        "predio": {
            "path": str(predio_path),
            "vertices": len(predio_ring),
            "areaHa": stats["predioAreaHa"],
        },
        "stats": stats,
        "trees": [],  # KPI = cobertura, no inventario
        "coverage": coverage_payload,
        "expand": {
            "backup": str(backup),
            "baseCrowns": len(trees),
            "gapPatchesAdded": gap_added,
            "note": "Partió de copas existentes; huecos solo suman a cobertura",
        },
    }

    cov_json = out_dir / "airci-coverage-result.json"
    cov_json.write_text(json.dumps(out_payload, ensure_ascii=False), encoding="utf-8")

    # También actualizar el light de canopy con la cobertura nueva (conserva copas)
    canopy_out = {
        **payload,
        "created_at": out_payload["created_at"],
        "mode": "crowns_and_franjas",
        "stats": {
            **(payload.get("stats") or {}),
            "coverPct": stats["coverPct"],
            "barePct": stats["barePct"],
            "cultivationSurfaceM2": stats["cultivationSurfaceM2"],
            "canopyVolumeM3": stats["canopyVolumeM3"],
            "coverageMethod": stats["coverageMethod"],
            "gapPatchesAdded": gap_added,
        },
        "coverage": coverage_payload,
    }
    light = out_dir / "airci-canopy-result-light.json"
    light.write_text(json.dumps(canopy_out, ensure_ascii=False), encoding="utf-8")
    (out_dir / "airci-canopy-result.json").write_text(
        json.dumps(canopy_out, ensure_ascii=False), encoding="utf-8"
    )

    features = []
    for i, poly in enumerate(polygons_out, start=1):
        ring = poly.get("latlngs") or []
        coords = [[lng, lat] for lat, lng in ring]
        if coords and coords[0] != coords[-1]:
            coords.append(coords[0])
        if len(coords) < 4:
            continue
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "id": i,
                    "area_m2": poly.get("areaM2"),
                    "kind": "coverage",
                },
                "geometry": {"type": "Polygon", "coordinates": [coords]},
            }
        )
    (out_dir / "airci-coverage.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False),
        encoding="utf-8",
    )

    print(
        json.dumps(
            {
                "coverPct": stats["coverPct"],
                "cultivationSurfaceM2": stats["cultivationSurfaceM2"],
                "canopyVolumeM3": stats["canopyVolumeM3"],
                "polygons": len(polygons_out),
                "gapPatchesAdded": gap_added,
                "coverageJson": str(cov_json),
                "importHint": "Preferir airci-coverage-result.json (modo cobertura)",
            },
            indent=2,
            ensure_ascii=False,
        ),
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
