#!/usr/bin/env python3
"""Detecta huecos locales (claros sin dosel) dentro de la masa de cultivo.

No marca la calle entre hileras: solo claros concretos dentro del footprint
del dosel (faltantes / huecos de hilera).

Uso:
  python build_coverage_gaps.py --json .../airci-coverage-result.json --predio .../airci-predio.geojson
"""

from __future__ import annotations

import argparse
import json
import math
from datetime import datetime, timezone
from pathlib import Path

from shapely.geometry import shape
from shapely.ops import unary_union
from shapely.validation import make_valid

from franjas_engine import _as_polygon, _poly_from_latlng, _poly_to_latlng_dict


def build_gaps(
    polygons: list[dict],
    predio_ring: list[tuple[float, float]],
    *,
    footprint_buffer_m: float = 2.4,
    open_m: float = 0.85,
    min_m2: float = 8.0,
    max_m2: float = 900.0,
) -> list[dict]:
    if not polygons or len(predio_ring) < 3:
        return []
    lat0 = float(sum(p[0] for p in predio_ring) / len(predio_ring))
    lng0 = float(sum(p[1] for p in predio_ring) / len(predio_ring))
    predio_m = _poly_from_latlng(list(predio_ring), lat0, lng0)
    if predio_m is None:
        return []
    parts = []
    for p in polygons:
        pm = _poly_from_latlng(p.get("latlngs") or [], lat0, lng0)
        if pm is not None and pm.area >= 0.5:
            parts.append(pm)
    if not parts:
        return []
    cover_u = unary_union(parts)
    foot = cover_u.buffer(footprint_buffer_m).intersection(predio_m)
    if foot.is_empty:
        return []
    inner = foot.difference(cover_u)
    if open_m > 0:
        inner = inner.buffer(-open_m).buffer(open_m)
    geoms: list = []
    if inner.is_empty:
        return []
    if inner.geom_type == "Polygon":
        geoms = [inner]
    elif inner.geom_type == "MultiPolygon":
        geoms = list(inner.geoms)
    else:
        for g in getattr(inner, "geoms", []):
            p = _as_polygon(g)
            if p is not None:
                geoms.append(p)
    geoms = [g for g in geoms if min_m2 <= g.area <= max_m2]
    geoms = sorted(geoms, key=lambda g: -g.area)
    m_lat = 111320.0
    m_lng = 111320.0 * math.cos(math.radians(lat0))
    out: list[dict] = []
    for i, g in enumerate(geoms, start=1):
        d = _poly_to_latlng_dict(g, lat0, lng0, f"hueco-{i}")
        if not d:
            continue
        c = g.centroid
        d["center"] = [lat0 + c.y / m_lat, lng0 + c.x / m_lng]
        out.append(d)
    return out


def _load_predio_ring(path: Path) -> list[tuple[float, float]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("type") == "FeatureCollection":
        geom = data["features"][0]["geometry"]
    elif data.get("type") == "Feature":
        geom = data["geometry"]
    else:
        geom = data
    g = make_valid(shape(geom))
    return [(float(lat), float(lng)) for lng, lat in g.exterior.coords]


def main() -> int:
    ap = argparse.ArgumentParser(description="Huecos locales de cobertura foliar")
    ap.add_argument("--json", type=Path, required=True)
    ap.add_argument("--predio", type=Path, required=True)
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--min-m2", type=float, default=8.0)
    ap.add_argument("--max-m2", type=float, default=900.0)
    args = ap.parse_args()

    json_path = args.json.expanduser().resolve()
    out_path = (args.out or json_path).expanduser().resolve()
    payload = json.loads(json_path.read_text(encoding="utf-8"))
    cov = payload.get("coverage") or {}
    polys = list(cov.get("polygons") or [])
    ring = _load_predio_ring(args.predio.expanduser().resolve())
    gaps = build_gaps(polys, ring, min_m2=args.min_m2, max_m2=args.max_m2)
    total = sum(float(g.get("areaM2") or 0) for g in gaps)

    cov["gaps"] = gaps
    cov["gapsMinM2"] = args.min_m2
    cov["gapsMaxM2"] = args.max_m2
    cov["gapsTotalM2"] = round(total, 1)
    cov["gapsCount"] = len(gaps)
    cov["gapsMethod"] = "footprint_inner_v1"
    payload["coverage"] = cov
    stats = dict(payload.get("stats") or {})
    stats["gapsCount"] = len(gaps)
    stats["gapsTotalM2"] = round(total, 1)
    stats["gapsTopM2"] = [round(float(g["areaM2"]), 1) for g in gaps[:10]]
    payload["stats"] = stats
    payload["created_at"] = datetime.now(timezone.utc).isoformat()

    out_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    print("OK", out_path)
    print(f"gaps={len(gaps)} total_m2={total:.1f} top={[round(g['areaM2'],1) for g in gaps[:5]]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
