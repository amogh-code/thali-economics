"""Pack everything the page needs into js/data.js."""
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

from engine import ANOM, FOODS, H, KINDS, NORMAL, P, PEAK, R, RI, ROOT, C

COS = math.cos(math.radians(22.5))
W = 600


def path(geom, x0, y1, k):
    polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
    d, best, at = [], 0, (0, 0)
    for poly in polys:
        for n, ring in enumerate(poly):
            pts = [((x - x0) * COS * k, (y1 - y) * k) for x, y in ring]
            a = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:])) / 2
            if abs(a) < 0.6 and len(polys) > 1:
                continue
            d.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in pts[:-1]) + "Z")
            if n == 0 and abs(a) > best:
                best = abs(a)
                at = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    return "".join(d), at


def main():
    geo = json.loads((ROOT / "data/states.geo.json").read_text())
    xy = [c for f in geo["features"] for p in ([f["geometry"]["coordinates"]] if f["geometry"]["type"] == "Polygon" else f["geometry"]["coordinates"]) for c in p[0]]
    x0, x1 = min(c[0] for c in xy), max(c[0] for c in xy)
    y0, y1 = min(c[1] for c in xy), max(c[1] for c in xy)
    assert y1 > 37 and x1 > 97, "map must show the full official boundary"
    k = W / ((x1 - x0) * COS)
    states = {}
    ms = {"jja": [6, 7, 8], "son": [9, 10, 11]}
    for f in geo["features"]:
        n = f["properties"]["name"]
        d, at = path(f["geometry"], x0, y1, k)
        states[n] = {"d": d, "at": [round(v, 1) for v in at],
                     "n": [round(float(NORMAL.loc[m, n] / PEAK[n]), 4) for m in range(6, 12)]}
    rain = {}
    for y in range(1998, 2027):
        rain[y] = {}
        for s, m in ms.items():
            lab = [f"{y}-{i:02d}" for i in m]
            rain[y][s] = [round(float((R.loc[lab, n].sum() / NORMAL.loc[m, n].sum() - 1) * 100)) for n in states]
    q = {}
    for f, c in FOODS.items():
        if c:
            q[f] = {y: RI[f].loc[f"{y}-06":f"{y}-11"].round(4).values.tolist() for y in range(1998, 2027)}
    weights = {f: {s: round(v / sum(C[c]["w"].values()), 4) for s, v in C[c]["w"].items()} for f, c in FOODS.items() if c}
    fuel = pd.read_csv(ROOT / "data/fuel_monthly.csv", index_col=0)
    eng = json.loads((ROOT / "data/engine.json").read_text())
    rec = json.loads((ROOT / "data/recipe.json").read_text())
    gap = {f: {y: round(float(np.log(P.loc[f"{y}-05", f]) - np.log(P[f]).loc[:f"{y}-05"].iloc[-24:].mean()), 4) for y in range(2011, 2027)} for f in FOODS}
    out = {"months0": P.index[0], "prices": {f: P[f].round(2).tolist() for f in FOODS},
           "fuel": {k2: [None if pd.isna(v) else round(v, 2) for v in fuel[k2].reindex(P.index)] for k2 in ("diesel", "lpg")},
           "gap": gap, "recipe": rec, "engine": eng, "weights": weights, "irrigated": {f: C[c].get("irrigated_pct") for f, c in FOODS.items() if c},
           "states": states, "rain": rain, "q": q, "box": [W, round((y1 - y0) * k)], "kinds": KINDS}
    s = json.dumps(out, separators=(",", ":"))
    (ROOT / "js/data.js").write_text("// built by pipeline/export.py\nexport default " + s + ";\n")
    print(len(s) // 1024, "kB")


if __name__ == "__main__":
    main()
