#!/usr/bin/env python3
"""Rellena huecos en una capa AirCI YA BUENA.

No re-segmenta copas existentes. Solo:
  1) DeepForest busca cajas
  2) Descarta las que caen sobre copas ya presentes
  3) SAM solo en cajas-hueco
  4) Une al JSON + franjas

Uso:
  python fill_gaps.py \\
    --json .../airci-canopy-result-light.json \\
    --tif .../orthophoto.tif \\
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

import cv2
import numpy as np
import rasterio
from rasterio.warp import transform as warp_transform
from rasterio.windows import Window

from deepforest_engine import (
    _load_model,
    _nms_boxes,
    _px_to_wgs84,
    _to_u8_rgb,
)
from refine_layer import (
    _load_predio_ring,
    _poly_area_m2,
    _ring_to_poly,
    merge_duplicate_trees_clean,
)
from sam_contour import contour_from_sam_box, load_sam


def _wgs84_to_px(
    dataset: rasterio.io.DatasetReader,
    latlngs: list,
) -> list[tuple[float, float]]:
    if not latlngs:
        return []
    lats = [float(p[0]) for p in latlngs if isinstance(p, (list, tuple)) and len(p) >= 2]
    lngs = [float(p[1]) for p in latlngs if isinstance(p, (list, tuple)) and len(p) >= 2]
    if len(lats) < 3:
        return []
    if dataset.crs and str(dataset.crs).upper() not in {"EPSG:4326", "WGS84"}:
        xs, ys = warp_transform("EPSG:4326", dataset.crs, lngs, lats)
    else:
        xs, ys = lngs, lats
    rows, cols = rasterio.transform.rowcol(dataset.transform, xs, ys)
    return [(float(c), float(r)) for c, r in zip(cols, rows)]


def _point_in_predio(lat: float, lng: float, ring: list[tuple[float, float]] | None) -> bool:
    if not ring or len(ring) < 3:
        return True
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        lat_i, lng_i = ring[i]
        lat_j, lng_j = ring[j]
        if ((lng_i > lng) != (lng_j > lng)) and (
            lat < (lat_j - lat_i) * (lng - lng_i) / (lng_j - lng_i + 1e-18) + lat_i
        ):
            inside = not inside
        j = i
    return inside


def _build_occupied_mask(
    dataset: rasterio.io.DatasetReader,
    trees: list[dict],
    *,
    dilate_px: int = 6,
) -> np.ndarray:
    """Máscara uint8 de píxeles ya cubiertos por copas existentes (+ dilate)."""
    # Downsample for speed if huge
    scale = 1
    max_dim = max(dataset.width, dataset.height)
    if max_dim > 6000:
        scale = int(math.ceil(max_dim / 4000))
    w = max(1, dataset.width // scale)
    h = max(1, dataset.height // scale)
    mask = np.zeros((h, w), dtype=np.uint8)
    for t in trees:
        ring = t.get("latlngs") or []
        pts = _wgs84_to_px(dataset, ring)
        if len(pts) < 3:
            continue
        arr = np.array([[int(round(x / scale)), int(round(y / scale))] for x, y in pts], dtype=np.int32)
        cv2.fillPoly(mask, [arr], 255)
    if dilate_px > 0:
        k = max(1, int(round(dilate_px / scale)))
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k * 2 + 1, k * 2 + 1))
        mask = cv2.dilate(mask, kernel, iterations=1)
    return mask, scale


def _box_overlap_frac(mask: np.ndarray, scale: int, box: dict) -> float:
    x0 = max(0, int(box["xmin"] / scale))
    y0 = max(0, int(box["ymin"] / scale))
    x1 = min(mask.shape[1], int(math.ceil(box["xmax"] / scale)))
    y1 = min(mask.shape[0], int(math.ceil(box["ymax"] / scale)))
    if x1 <= x0 or y1 <= y0:
        return 1.0
    crop = mask[y0:y1, x0:x1]
    if crop.size == 0:
        return 1.0
    return float(np.count_nonzero(crop)) / float(crop.size)


def _detect_boxes(
    path: str,
    weights: str,
    *,
    score_thresh: float,
    patch_overlap: float = 0.25,
    progress=None,
) -> tuple[list[dict], float | None]:
    def report(pct: int, phase: str) -> None:
        if progress:
            progress(pct, phase)
        else:
            print(f"[{pct:3d}%] {phase}", flush=True)

    model, _ver = _load_model(weights)
    try:
        if hasattr(model, "config") and isinstance(model.config, dict):
            model.config["score_thresh"] = score_thresh
        if hasattr(model, "model") and hasattr(model.model, "score_thresh"):
            model.model.score_thresh = score_thresh
    except Exception:
        pass

    with rasterio.open(path) as dataset:
        gsd_m = None
        try:
            from detector import _meters_per_pixel

            gsd_m = _meters_per_pixel(dataset, None)
        except Exception:
            gsd_m = 0.05

        if gsd_m and gsd_m > 0:
            patch_size = int(round(40.0 / gsd_m))
            patch_size = max(400, min(1200, patch_size))
        else:
            patch_size = 800
        step = max(64, int(round(patch_size * (1.0 - patch_overlap))))

        def _uniq(seq: list[int]) -> list[int]:
            seen = set()
            out = []
            for v in seq:
                if v not in seen:
                    seen.add(v)
                    out.append(v)
            return out

        x_starts = _uniq(list(range(0, max(1, dataset.width - patch_size + 1), step)))
        y_starts = _uniq(list(range(0, max(1, dataset.height - patch_size + 1), step)))
        if x_starts[-1] != max(0, dataset.width - patch_size):
            x_starts.append(max(0, dataset.width - patch_size))
        if y_starts[-1] != max(0, dataset.height - patch_size):
            y_starts.append(max(0, dataset.height - patch_size))
        x_starts = _uniq(x_starts)
        y_starts = _uniq(y_starts)
        total = max(1, len(x_starts) * len(y_starts))

        boxes_all: list[dict] = []
        done = 0
        for y0 in y_starts:
            for x0 in x_starts:
                w = min(patch_size, dataset.width - x0)
                h = min(patch_size, dataset.height - y0)
                if w < 64 or h < 64:
                    done += 1
                    continue
                window = Window(x0, y0, w, h)
                tile = dataset.read(
                    indexes=list(range(1, min(dataset.count, 3) + 1)),
                    window=window,
                    boundless=False,
                )
                rgb = _to_u8_rgb(tile)
                try:
                    pred = model.predict_image(image=rgb)
                except TypeError:
                    pred = model.predict_image(np.array(rgb))
                if pred is None:
                    done += 1
                    report(10 + int(55 * done / total), f"DF huecos {done}/{total}")
                    continue
                try:
                    records = pred.to_dict("records")
                except Exception:
                    records = []
                for row in records:
                    try:
                        score = float(row.get("score") or row.get("confidence") or 0)
                        if score < score_thresh:
                            continue
                        boxes_all.append(
                            {
                                "xmin": float(row["xmin"]) + x0,
                                "ymin": float(row["ymin"]) + y0,
                                "xmax": float(row["xmax"]) + x0,
                                "ymax": float(row["ymax"]) + y0,
                                "score": score,
                            }
                        )
                    except Exception:
                        continue
                done += 1
                report(10 + int(55 * done / total), f"DF huecos {done}/{total}")

        boxes_all = _nms_boxes(boxes_all, 0.3)
        return boxes_all, gsd_m


def main() -> int:
    ap = argparse.ArgumentParser(description="Rellenar huecos SAM sin tocar copas buenas")
    ap.add_argument("--json", type=Path, required=True)
    ap.add_argument("--tif", type=Path, required=True)
    ap.add_argument("--weights", type=Path, required=True)
    ap.add_argument("--predio", type=Path, default=None)
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--score-thresh", type=float, default=0.08)
    ap.add_argument(
        "--max-occupied",
        type=float,
        default=0.22,
        help="Si la caja solapa > esto con copas existentes, se ignora",
    )
    ap.add_argument("--dilate-px", type=int, default=8)
    ap.add_argument("--min-canopy-m", type=float, default=1.2)
    ap.add_argument("--max-canopy-m", type=float, default=10.0)
    args = ap.parse_args()

    json_path = args.json.expanduser().resolve()
    tif = args.tif.expanduser().resolve()
    weights = args.weights.expanduser().resolve()
    out_dir = (args.out or json_path.parent).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    payload = json.loads(json_path.read_text(encoding="utf-8"))
    existing = list(payload.get("trees") or [])
    print(f"Copas existentes: {len(existing)} (se conservan)", flush=True)

    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup = out_dir / f"airci-canopy-result-backup-prefill-{stamp}.json"
    shutil.copy2(json_path, backup)
    print(f"Backup: {backup}", flush=True)

    predio_path = args.predio.expanduser().resolve() if args.predio else None
    predio_ring = _load_predio_ring(predio_path)

    print("DeepForest (solo detección de cajas)…", flush=True)
    boxes, gsd_m = _detect_boxes(
        str(tif),
        str(weights),
        score_thresh=float(args.score_thresh),
    )
    print(f"Cajas DF tras NMS: {len(boxes)}", flush=True)

    with rasterio.open(tif) as dataset:
        print("Máscara de ocupado (copas actuales)…", flush=True)
        occ_mask, scale = _build_occupied_mask(
            dataset, existing, dilate_px=int(args.dilate_px)
        )

        gap_boxes = []
        for box in boxes:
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
                if diam < args.min_canopy_m * 0.55 or diam > args.max_canopy_m * 1.35:
                    continue
            frac = _box_overlap_frac(occ_mask, scale, box)
            if frac > float(args.max_occupied):
                continue
            gap_boxes.append(box)

        print(
            f"Huecos candidatos (caja casi libre): {len(gap_boxes)} / {len(boxes)}",
            flush=True,
        )
        if not gap_boxes:
            print("Sin huecos nuevos. Capa sin cambios.", flush=True)
            return 0

        print("Cargando SAM…", flush=True)
        sam = load_sam("mobile_sam.pt")
        new_trees: list[dict] = []
        for i, box in enumerate(gap_boxes):
            if i % 20 == 0:
                print(f"[SAM huecos] {i}/{len(gap_boxes)} ok={len(new_trees)}", flush=True)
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
            ring_px, area_px = refined
            # rechazar si el contorno SAM cae muy sobre ocupado
            xs = [p[0] for p in ring_px]
            ys = [p[1] for p in ring_px]
            fake_box = {
                "xmin": min(xs),
                "ymin": min(ys),
                "xmax": max(xs),
                "ymax": max(ys),
            }
            if _box_overlap_frac(occ_mask, scale, fake_box) > 0.35:
                continue
            polygon = _px_to_wgs84(
                dataset,
                ring_px[:-1] if len(ring_px) > 3 and ring_px[0] == ring_px[-1] else ring_px,
            )
            centers = _px_to_wgs84(
                dataset,
                [(float(np.mean(xs)), float(np.mean(ys)))],
            )
            if not polygon or not centers:
                continue
            lat, lng = centers[0]
            if not _point_in_predio(lat, lng, predio_ring):
                continue
            area_m2 = float(area_px) * (gsd_m * gsd_m) if gsd_m else None
            # solape geométrico vs existentes (shapely)
            poly = _ring_to_poly(polygon)
            if poly is None:
                continue
            too_close = False
            for t in existing:
                op = _ring_to_poly(t.get("latlngs") or [])
                if op is None:
                    continue
                try:
                    inter = poly.intersection(op).area
                    if inter > 0 and inter / min(poly.area, op.area) > 0.25:
                        too_close = True
                        break
                    # centro nuevo dentro de existente
                    from shapely.geometry import Point

                    if op.contains(Point(lng, lat)):
                        too_close = True
                        break
                except Exception:
                    continue
            if too_close:
                continue
            if area_m2 is None:
                area_m2 = _poly_area_m2(poly, lat)
            new_trees.append(
                {
                    "id": 0,
                    "stableId": "gap-tmp",
                    "center": [float(lat), float(lng)],
                    "latlngs": polygon,
                    "areaM2": round(float(area_m2), 3),
                    "areaPx": round(float(area_px), 2),
                    "sem": {
                        "key": "verde",
                        "label": "Promedio",
                        "color": "#16a34a",
                        "fill": "#16a34a99",
                    },
                    "source": "cursor_fill_gap_sam",
                    "confidence": round(float(box["score"]) * 100.0, 1),
                }
            )
            # marcar ocupado para siguientes del mismo lote
            pts = _wgs84_to_px(dataset, polygon)
            if len(pts) >= 3:
                arr = np.array(
                    [[int(round(x / scale)), int(round(y / scale))] for x, y in pts],
                    dtype=np.int32,
                )
                cv2.fillPoly(occ_mask, [arr], 255)

    print(f"Nuevas copas SAM en huecos: {len(new_trees)}", flush=True)
    merged = existing + new_trees
    merged, merge_events = merge_duplicate_trees_clean(merged, max_center_m=2.6, min_iou=0.08)
    print(f"Tras absorb fragmentos: {len(merged)} (fusiones={merge_events})", flush=True)

    # semáforo
    areas = [float(t.get("areaM2") or 0) for t in merged]
    mean_a = float(np.mean(areas)) if areas else 0.0
    std_a = float(np.std(areas)) if areas else 0.0
    for t in merged:
        a = float(t.get("areaM2") or 0)
        z = (a - mean_a) / (std_a + 1e-6) if areas else 0.0
        if z <= -1.0:
            key, label, color = "rojo", "Muy bajo", "#dc2626"
        elif z <= -0.35:
            key, label, color = "amarillo", "Por debajo", "#d97706"
        elif z >= 1.0:
            key, label, color = "azul", "Por encima", "#2563eb"
        else:
            key, label, color = "verde", "Promedio", "#16a34a"
        t["sem"] = {"key": key, "label": label, "color": color, "fill": color + "99"}

    stats = dict(payload.get("stats") or {})
    stats["count"] = len(merged)
    stats["resultTrees"] = len(merged)
    stats["fillGapsAt"] = datetime.now(timezone.utc).isoformat()
    stats["fillGapsAdded"] = len(new_trees)
    stats["fillGapsBefore"] = len(existing)

    coverage_payload = payload.get("coverage")
    try:
        from franjas_engine import build_franjas_from_crowns

        if merged and predio_ring:
            print("Recalculando franjas…", flush=True)
            fr = build_franjas_from_crowns(
                merged,
                predio_ring,
                mean_canopy_height_m=float(stats.get("meanCanopyHeightM") or 4.0),
                ortho_path=str(tif),
            )
            if fr.get("ok"):
                stats["coverPct"] = fr["coverPct"]
                stats["barePct"] = fr["barePct"]
                stats["cultivationSurfaceM2"] = fr["cultivationSurfaceM2"]
                stats["canopyVolumeM3"] = fr["canopyVolumeM3"]
                stats["franjaCount"] = fr["franjaCount"]
                stats["coverageMethod"] = fr["method"] + "+fill_gaps"
                if fr.get("treesClean"):
                    merged = fr["treesClean"]
                    stats["count"] = len(merged)
                    stats["resultTrees"] = len(merged)
                coverage_payload = {
                    "method": stats["coverageMethod"],
                    "kind": "franjas",
                    "coverPct": fr["coverPct"],
                    "barePct": fr["barePct"],
                    "cultivationSurfaceM2": fr["cultivationSurfaceM2"],
                    "canopyVolumeM3": fr["canopyVolumeM3"],
                    "meanCanopyHeightM": fr["meanCanopyHeightM"],
                    "mergeGapM": fr["mergeGapM"],
                    "polygons": fr["polygons"],
                }
                print(
                    f"Cobertura: {fr['coverPct']:.2f}% · {fr['cultivationSurfaceM2']:.0f} m²",
                    flush=True,
                )
    except Exception as exc:
        print(f"Franjas omitidas: {exc}", flush=True)

    out_payload = {
        "format": "airci_cursor_result_v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": "cursor_fill_gaps",
        "mode": "crowns_and_franjas" if coverage_payload else "crowns",
        "ortho": payload.get("ortho")
        or {"path": str(tif), "filename": tif.name},
        "predio": payload.get("predio"),
        "stats": stats,
        "trees": merged,
        "coverage": coverage_payload,
        "fill_gaps": {
            "backup": str(backup),
            "before": len(existing),
            "added": len(new_trees),
            "after": len(merged),
            "score_thresh": float(args.score_thresh),
            "note": "Solo SAM en huecos; copas previas conservadas",
        },
    }

    full = out_dir / "airci-canopy-result.json"
    light = out_dir / "airci-canopy-result-light.json"
    text = json.dumps(out_payload, ensure_ascii=False)
    full.write_text(text, encoding="utf-8")
    light.write_text(text, encoding="utf-8")

    features = []
    for t in merged:
        ring = t.get("latlngs") or []
        coords = [[lng, lat] for lat, lng in ring]
        if coords and coords[0] != coords[-1]:
            coords.append(coords[0])
        if len(coords) < 4:
            continue
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "id": t.get("id"),
                    "area_m2": t.get("areaM2"),
                    "sem": (t.get("sem") or {}).get("key"),
                    "source": t.get("source"),
                },
                "geometry": {"type": "Polygon", "coordinates": [coords]},
            }
        )
    (out_dir / "airci-canopy.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False),
        encoding="utf-8",
    )
    print(
        f"Listo: {len(existing)} + {len(new_trees)} → {len(merged)} · {light}",
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
