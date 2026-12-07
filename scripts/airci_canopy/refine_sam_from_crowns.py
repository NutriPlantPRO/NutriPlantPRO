#!/usr/bin/env python3
"""Re-sacar contorno SAM de copas YA detectadas (sin re-correr DeepForest).

Quién: el agente / pipeline local. Tú no dibujas nada.

Salida: carpeta preview (no pisa oficial) con:
  - airci-canopy-result-light.json (copas nuevas)
  - airci-coverage-result.json (unión)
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
from rasterio.warp import transform as warp_transform

from deepforest_engine import _px_to_wgs84
from franjas_engine import build_franjas_from_crowns
from refine_layer import _load_predio_ring
from sam_contour import contour_from_sam_box, load_sam


def _ring_to_px(
    ds: rasterio.io.DatasetReader, ring: list
) -> tuple[float, float, float, float] | None:
    lats, lngs = [], []
    for pt in ring:
        if isinstance(pt, (list, tuple)) and len(pt) >= 2:
            lats.append(float(pt[0]))
            lngs.append(float(pt[1]))
    if len(lats) < 3:
        return None
    if ds.crs and str(ds.crs).upper() not in {"EPSG:4326", "WGS84"}:
        xs, ys = warp_transform("EPSG:4326", ds.crs, lngs, lats)
    else:
        xs, ys = lngs, lats
    rows, cols = rasterio.transform.rowcol(ds.transform, xs, ys)
    return float(min(cols)), float(min(rows)), float(max(cols)), float(max(rows))


def main() -> int:
    ap = argparse.ArgumentParser(description="Re-SAM contornos desde copas existentes")
    ap.add_argument("--crowns", type=Path, required=True)
    ap.add_argument("--tif", type=Path, required=True)
    ap.add_argument("--predio", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True, help="Carpeta preview (nueva)")
    ap.add_argument("--sam-weights", type=str, default="mobile_sam.pt")
    ap.add_argument("--pad-frac", type=float, default=0.22)
    ap.add_argument("--merge-gap-m", type=float, default=0.55)
    ap.add_argument("--height-m", type=float, default=4.0)
    ap.add_argument("--limit", type=int, default=0, help="0=todas; >0 smoke test")
    args = ap.parse_args()

    crowns_path = args.crowns.expanduser().resolve()
    tif = args.tif.expanduser().resolve()
    predio = args.predio.expanduser().resolve()
    out_dir = args.out.expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    payload = json.loads(crowns_path.read_text(encoding="utf-8"))
    trees_in = list(payload.get("trees") or [])
    if args.limit and args.limit > 0:
        trees_in = trees_in[: int(args.limit)]
    predio_ring = _load_predio_ring(predio)
    if not trees_in or not predio_ring:
        print("Faltan copas o predio")
        return 1

    print(f"Re-SAM {len(trees_in)} copas → {out_dir}", flush=True)
    sam = load_sam(args.sam_weights)
    trees_out: list[dict] = []
    ok = skip = 0

    with rasterio.open(tif) as ds:
        gsd = None
        try:
            gsd = float(abs(ds.transform.a))
        except Exception:
            gsd = None
        for i, t in enumerate(trees_in):
            if i % 50 == 0:
                print(f"[re-SAM] {i}/{len(trees_in)} ok={ok} skip={skip}", flush=True)
            ring = t.get("latlngs") or t.get("polygon_json") or []
            # Si viene [lng, lat] ( |x| > 90 ), pasar a [lat, lng]
            if ring and isinstance(ring[0], (list, tuple)) and len(ring[0]) >= 2:
                if abs(float(ring[0][0])) > 90.0:
                    ring = [[p[1], p[0]] for p in ring]
            bbox = _ring_to_px(ds, ring)
            if bbox is None:
                skip += 1
                continue
            xmin, ymin, xmax, ymax = bbox
            # si el anillo es muy chico, expandir un poco desde centro
            if (xmax - xmin) < 8 or (ymax - ymin) < 8:
                skip += 1
                continue
            refined = contour_from_sam_box(
                ds,
                xmin,
                ymin,
                xmax,
                ymax,
                model=sam,
                weights=args.sam_weights,
                pad_frac=float(args.pad_frac),
                scrub_shadow=True,
                edge_grow_px=3,
            )
            if refined is None:
                # conservar original si SAM falla
                trees_out.append(t)
                skip += 1
                continue
            ring_px, area_px = refined
            poly = _px_to_wgs84(
                ds,
                ring_px[:-1] if len(ring_px) > 3 and ring_px[0] == ring_px[-1] else ring_px,
            )
            if not poly or len(poly) < 3:
                trees_out.append(t)
                skip += 1
                continue
            xs = [p[0] for p in ring_px]
            ys = [p[1] for p in ring_px]
            cx = float(np.mean(xs))
            cy = float(np.mean(ys))
            centers = _px_to_wgs84(ds, [(cx, cy)])
            if not centers:
                trees_out.append(t)
                skip += 1
                continue
            lat, lng = centers[0]
            area_m2 = float(area_px) * (gsd * gsd) if gsd else t.get("areaM2")
            trees_out.append(
                {
                    "id": t.get("id") or (ok + 1),
                    "stableId": t.get("stableId") or t.get("stable_id") or f"sam-{ok + 1}",
                    "center": [float(lat), float(lng)],
                    "latlngs": [[float(a), float(b)] for a, b in poly],
                    "areaM2": round(float(area_m2), 3) if area_m2 is not None else None,
                    "confidence": t.get("confidence") or 50,
                    "sem": t.get("sem")
                    or {"key": "verde", "label": "Promedio", "color": "#16a34a", "fill": "#16a34a99"},
                    "source": "cursor_resam_v2",
                }
            )
            ok += 1

    print(f"Listo re-SAM: ok={ok} skip/orig={skip} total_out={len(trees_out)}", flush=True)

    light = {
        "format": "airci_cursor_result_v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": "cursor_refine_sam_from_crowns",
        "mode": "canopy",
        "ortho": payload.get("ortho") or {"path": str(tif), "filename": tif.name},
        "predio": {"path": str(predio), "vertices": len(predio_ring)},
        "stats": {"count": len(trees_out), "resultTrees": len(trees_out)},
        "trees": trees_out,
        "refine_sam": {
            "padFrac": float(args.pad_frac),
            "scrubShadow": True,
            "ok": ok,
            "skip": skip,
        },
    }
    light_path = out_dir / "airci-canopy-result-light.json"
    light_path.write_text(json.dumps(light, ensure_ascii=False), encoding="utf-8")

    print("Unión cobertura…", flush=True)
    fr = build_franjas_from_crowns(
        trees_out,
        predio_ring,
        merge_gap_m=float(args.merge_gap_m),
        mean_canopy_height_m=float(args.height_m),
        ortho_path=str(tif),
    )
    if not fr.get("ok"):
        print(f"Franjas falló: {fr.get('error')}")
        return 2

    cov = {
        "method": "crown_foliar_union_resam_v2",
        "kind": "foliar_canopy",
        "coverPct": fr.get("coverPct"),
        "barePct": fr.get("barePct"),
        "cultivationSurfaceM2": fr.get("cultivationSurfaceM2"),
        "canopyVolumeM3": fr.get("canopyVolumeM3"),
        "meanCanopyHeightM": float(args.height_m),
        "mergeGapM": float(args.merge_gap_m),
        "polygons": fr.get("polygons") or [],
        "note": "Preview re-SAM; no oficial hasta QA",
    }
    stats = {
        "coverPct": fr.get("coverPct"),
        "barePct": fr.get("barePct"),
        "cultivationSurfaceM2": fr.get("cultivationSurfaceM2"),
        "canopyAreaM2": fr.get("cultivationSurfaceM2"),
        "canopyVolumeM3": fr.get("canopyVolumeM3"),
        "meanCanopyHeightM": float(args.height_m),
        "predioAreaHa": fr.get("predioAreaHa"),
        "coverageMethod": cov["method"],
        "mergeGapM": float(args.merge_gap_m),
        "count": None,
        "source": "cursor_refine_sam_from_crowns",
    }
    cov_payload = {
        "format": "airci_cursor_result_v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": "cursor_refine_sam_from_crowns",
        "mode": "coverage",
        "ortho": light["ortho"],
        "predio": {"path": str(predio), "areaHa": fr.get("predioAreaHa")},
        "stats": stats,
        "trees": [],
        "coverage": cov,
    }
    cov_path = out_dir / "airci-coverage-result.json"
    cov_path.write_text(json.dumps(cov_payload, ensure_ascii=False), encoding="utf-8")

    # Copia predio para que el preview sea autocontenido
    try:
        shutil.copy2(predio, out_dir / "airci-predio.geojson")
    except Exception:
        pass

    print(
        json.dumps(
            {
                "coverPct": stats["coverPct"],
                "m2": stats["cultivationSurfaceM2"],
                "trees": len(trees_out),
                "samOk": ok,
                "out": str(out_dir),
                "coverage": str(cov_path),
            },
            indent=2,
            ensure_ascii=False,
        ),
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
