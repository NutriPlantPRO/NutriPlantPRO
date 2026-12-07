#!/usr/bin/env python3
"""Un solo comando: orto + predio (+ weights) → airci-coverage-result.json

No desarmar la postura: DF FT → SAM → unión dosel merge 0.85 m → KPI.

Uso:
  ./.venv/bin/python run_coverage_pipeline.py \\
    --tif /ruta/orthophoto.tif \\
    --predio /ruta/airci-predio.geojson \\
    --weights /ruta/airci-campo1.pt \\
    --out /ruta/salida
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path


def main() -> int:
    ap = argparse.ArgumentParser(description="AirCI: orto→cobertura foliar (un comando)")
    ap.add_argument("--tif", type=Path, required=True)
    ap.add_argument("--predio", type=Path, required=True)
    ap.add_argument("--weights", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--height-m", type=float, default=4.0)
    ap.add_argument("--merge-gap-m", type=float, default=0.85)
    ap.add_argument("--score-thresh", type=float, default=0.10)
    ap.add_argument(
        "--skip-detect",
        action="store_true",
        help="Si ya existe airci-canopy-result-light.json en --out, solo franjas",
    )
    args = ap.parse_args()

    here = Path(__file__).resolve().parent
    py = sys.executable
    tif = args.tif.expanduser().resolve()
    predio = args.predio.expanduser().resolve()
    weights = args.weights.expanduser().resolve()
    out_dir = args.out.expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    for p, label in ((tif, "tif"), (predio, "predio"), (weights, "weights")):
        if not p.is_file():
            print(f"No existe {label}: {p}", file=sys.stderr)
            return 1

    light = out_dir / "airci-canopy-result-light.json"

    if not args.skip_detect or not light.is_file():
        print("== 1/2 Detección DF+SAM ==", flush=True)
        r = subprocess.run(
            [
                py,
                str(here / "run_local.py"),
                str(tif),
                "--out",
                str(out_dir),
                "--weights",
                str(weights),
                "--predio",
                str(predio),
                "--contour",
                "sam",
                "--score-thresh",
                str(args.score_thresh),
            ],
            cwd=str(here),
        )
        if r.returncode != 0:
            return r.returncode
        if not light.is_file():
            # run_local may write airci-canopy-result.json
            alt = out_dir / "airci-canopy-result.json"
            if alt.is_file():
                light.write_text(alt.read_text(encoding="utf-8"), encoding="utf-8")
            else:
                print("No salió JSON de copas", file=sys.stderr)
                return 2
    else:
        print("== 1/2 Skip detect (copas existentes) ==", flush=True)

    print("== 2/2 Franjas / cobertura (merge 0.85) ==", flush=True)
    franjas_tmp = out_dir / "airci-canopy-result-light.json"
    r2 = subprocess.run(
        [
            py,
            str(here / "run_franjas.py"),
            str(franjas_tmp),
            "--predio",
            str(predio),
            "--ortho",
            str(tif),
            "--height-m",
            str(args.height_m),
            "--merge-gap-m",
            str(args.merge_gap_m),
            "--out",
            str(franjas_tmp),
        ],
        cwd=str(here),
    )
    if r2.returncode != 0:
        return r2.returncode

    payload = json.loads(franjas_tmp.read_text(encoding="utf-8"))
    cov = payload.get("coverage") or {}
    stats = dict(payload.get("stats") or {})
    stats["coverageMethod"] = "crown_foliar_union_v1"
    stats["mergeGapM"] = float(args.merge_gap_m)
    stats["count"] = None
    stats["source"] = "cursor_coverage_pipeline"

    coverage_out = {
        "method": "crown_foliar_union_v1",
        "kind": "foliar_canopy",
        "coverPct": cov.get("coverPct") or stats.get("coverPct"),
        "barePct": cov.get("barePct") or stats.get("barePct"),
        "cultivationSurfaceM2": cov.get("cultivationSurfaceM2")
        or stats.get("cultivationSurfaceM2"),
        "canopyVolumeM3": cov.get("canopyVolumeM3") or stats.get("canopyVolumeM3"),
        "meanCanopyHeightM": float(args.height_m),
        "mergeGapM": float(args.merge_gap_m),
        "polygons": cov.get("polygons") or [],
    }
    stats["coverPct"] = coverage_out["coverPct"]
    stats["barePct"] = coverage_out["barePct"]
    stats["cultivationSurfaceM2"] = coverage_out["cultivationSurfaceM2"]
    stats["canopyAreaM2"] = coverage_out["cultivationSurfaceM2"]
    stats["canopyVolumeM3"] = coverage_out["canopyVolumeM3"]

    out_payload = {
        "format": "airci_cursor_result_v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "source": "cursor_coverage_pipeline",
        "mode": "coverage",
        "ortho": payload.get("ortho") or {"path": str(tif), "filename": tif.name},
        "predio": {
            "path": str(predio),
            "areaHa": stats.get("predioAreaHa"),
        },
        "stats": stats,
        "trees": [],
        "coverage": coverage_out,
        "pipeline": {
            "mergeGapM": float(args.merge_gap_m),
            "contour": "sam",
            "note": "Postura fija: DF+SAM+unión 0.85. No morph agresivo.",
        },
    }
    cov_json = out_dir / "airci-coverage-result.json"
    cov_json.write_text(json.dumps(out_payload, ensure_ascii=False), encoding="utf-8")

    print(
        json.dumps(
            {
                "ok": True,
                "coverPct": coverage_out["coverPct"],
                "m2": coverage_out["cultivationSurfaceM2"],
                "m3": coverage_out["canopyVolumeM3"],
                "polygons": len(coverage_out["polygons"]),
                "json": str(cov_json),
                "crowns": str(light),
            },
            indent=2,
            ensure_ascii=False,
        ),
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
