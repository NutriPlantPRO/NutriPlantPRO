#!/usr/bin/env python3
"""Genera 3 PNG de QA (denso / medio / borde) cobertura vs orto.

Yo los leo; no hace falta deploy.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import numpy as np


def _ring_bounds(rings: list) -> tuple[float, float, float, float] | None:
    lats, lngs = [], []
    for ring in rings:
        for pt in ring:
            if isinstance(pt, (list, tuple)) and len(pt) >= 2:
                lats.append(float(pt[0]))
                lngs.append(float(pt[1]))
    if not lats:
        return None
    return min(lats), min(lngs), max(lats), max(lngs)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--coverage", type=Path, required=True)
    ap.add_argument("--tif", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--size", type=int, default=720)
    args = ap.parse_args()

    import cv2
    import rasterio
    from rasterio.windows import Window
    from rasterio.warp import transform as warp_transform
    from shapely.geometry import Polygon, mapping
    from rasterio import features as rio_features

    payload = json.loads(args.coverage.expanduser().read_text(encoding="utf-8"))
    cov = payload.get("coverage") or {}
    polys = list(cov.get("polygons") or [])
    rings = [p.get("latlngs") or [] for p in polys if (p.get("latlngs") or [])]
    if not rings:
        print("Sin polígonos")
        return 1

    # Tres zonas: centroide del polígono más grande, mediana, y uno de borde (área pequeña)
    scored = []
    for ring in rings:
        if len(ring) < 3:
            continue
        area = float(
            abs(
                sum(
                    ring[i][0] * ring[(i + 1) % len(ring)][1]
                    - ring[(i + 1) % len(ring)][0] * ring[i][1]
                    for i in range(len(ring))
                )
            )
            * 0.5
            * (111320**2)
            * math.cos(math.radians(ring[0][0]))
        )
        clat = sum(p[0] for p in ring) / len(ring)
        clng = sum(p[1] for p in ring) / len(ring)
        scored.append((area, clat, clng, ring))
    scored.sort(key=lambda x: x[0], reverse=True)
    if len(scored) < 3:
        picks = scored + scored[: max(0, 3 - len(scored))]
    else:
        picks = [
            scored[0],
            scored[len(scored) // 3],
            scored[min(len(scored) - 1, max(2, int(len(scored) * 0.75)))],
        ]
    labels = ["denso", "medio", "borde"]

    out_dir = args.out.expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    tif = args.tif.expanduser().resolve()
    half_m = 18.0  # ~36 m ventana

    with rasterio.open(tif) as ds:
        for label, (_a, clat, clng, _ring) in zip(labels, picks):
            m_lat = 111320.0
            m_lng = 111320.0 * math.cos(math.radians(clat))
            dlat = half_m / m_lat
            dlng = half_m / m_lng
            lats = [clat - dlat, clat + dlat, clat + dlat, clat - dlat]
            lngs = [clng - dlng, clng - dlng, clng + dlng, clng + dlng]
            if ds.crs and str(ds.crs).upper() not in {"EPSG:4326", "WGS84"}:
                xs, ys = warp_transform("EPSG:4326", ds.crs, lngs, lats)
            else:
                xs, ys = lngs, lats
            rows, cols = rasterio.transform.rowcol(ds.transform, xs, ys)
            r0, r1 = max(0, min(rows)), min(ds.height, max(rows) + 1)
            c0, c1 = max(0, min(cols)), min(ds.width, max(cols) + 1)
            if r1 - r0 < 20 or c1 - c0 < 20:
                continue
            h = r1 - r0
            w = c1 - c0
            tile = ds.read(indexes=[1, 2, 3], window=Window(c0, r0, w, h))
            rgb = np.dstack([tile[0], tile[1], tile[2]])
            if float(np.nanmax(rgb)) > 255:
                rgb_u8 = np.clip(rgb / 256.0, 0, 255).astype(np.uint8)
            else:
                rgb_u8 = np.clip(rgb, 0, 255).astype(np.uint8)

            # Máscara de cobertura en ventana
            win_transform = ds.window_transform(Window(c0, r0, w, h))
            shapes = []
            for ring in rings:
                coords = []
                for lat, lng in ring:
                    if ds.crs and str(ds.crs).upper() not in {"EPSG:4326", "WGS84"}:
                        xx, yy = warp_transform("EPSG:4326", ds.crs, [lng], [lat])
                        col, row = ~ds.transform * (xx[0], yy[0])
                    else:
                        col, row = ~ds.transform * (lng, lat)
                    coords.append((col - c0, row - r0))
                if len(coords) >= 3:
                    if coords[0] != coords[-1]:
                        coords.append(coords[0])
                    shapes.append({"type": "Polygon", "coordinates": [coords]})
            mask = np.zeros((h, w), dtype=np.uint8)
            if shapes:
                mask = rio_features.rasterize(
                    [(s, 1) for s in shapes],
                    out_shape=(h, w),
                    transform=rasterio.Affine(1, 0, 0, 0, 1, 0),
                    fill=0,
                    dtype=np.uint8,
                    all_touched=True,
                )

            overlay = rgb_u8.copy()
            green = overlay.copy()
            green[:, :, 1] = np.clip(green[:, :, 1].astype(np.int16) + 90, 0, 255).astype(np.uint8)
            green[:, :, 0] = (green[:, :, 0] * 0.55).astype(np.uint8)
            green[:, :, 2] = (green[:, :, 2] * 0.55).astype(np.uint8)
            m = mask > 0
            overlay[m] = (0.45 * overlay[m] + 0.55 * green[m]).astype(np.uint8)
            # Contorno
            cnts, _ = cv2.findContours(
                (mask * 255).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
            )
            cv2.drawContours(overlay, cnts, -1, (40, 220, 80), 1)

            side = int(args.size)
            vis = cv2.resize(overlay, (side, side), interpolation=cv2.INTER_AREA)
            # BGR for imwrite
            bgr = cv2.cvtColor(vis, cv2.COLOR_RGB2BGR)
            path = out_dir / f"qa-{label}.png"
            cv2.imwrite(str(path), bgr)
            print(f"wrote {path} center=({clat:.6f},{clng:.6f})", flush=True)

    cover = cov.get("coverPct")
    print(json.dumps({"coverPct": cover, "out": str(out_dir)}, ensure_ascii=False), flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
