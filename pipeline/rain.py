"""Monthly rain by state, January 1998 to November 2026, in millimetres.

2015-2025: India Meteorological Department (IMD) rain gauge grid.
1998-2014 and 2026: NASA GPM IMERG satellite rain, scaled month by month so its
2015-2025 average matches the gauges in each state. The near-real-time satellite
product reads 2026 too dry, so June-September 2026 is also scaled to the season
departures IMD published for each state (OFFICIAL_2026).
The satellite-versus-gauge agreement is printed before the two are joined.
"""
import argparse
import io
import json
import struct
from pathlib import Path

import numpy as np
import pandas as pd
import shapely
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[1]
# IMD season departures, 1 June - 29 September 2026, % of long period average
OFFICIAL_2026 = {
    "Maharashtra": -19, "Karnataka": -30, "Andhra Pradesh": -24, "Telangana": -17,
    "Tamil Nadu": -20, "Kerala": -28, "Madhya Pradesh": -4, "Gujarat": -10,
    "Rajasthan": -22, "Punjab": -41, "Haryana": -23, "Uttar Pradesh": 8,
    "Bihar": -32, "West Bengal": 2, "Odisha": 30,
}
MONSOON = ("06", "07", "08", "09")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--imerg", required=True)
    ap.add_argument("--imd", required=True)
    a = ap.parse_args()
    geo = json.loads((ROOT / "data" / "states.geo.json").read_text())
    states = {f["properties"]["name"]: shape(f["geometry"]).buffer(0) for f in geo["features"]}

    z = np.load(a.imerg)
    lat, lon, t = z["lat"], z["lon"], z["time"]
    days = pd.PeriodIndex(t, freq="M").days_in_month.values
    mm = z["p"] * days[:, None, None]
    LO, LA = np.meshgrid(lon, lat)
    half = (lat[1] - lat[0]) / 2
    cells = shapely.box(LO - half, LA - half, LO + half, LA + half)
    cos = np.cos(np.deg2rad(LA))
    out, imd = {}, {}
    g = pd.read_parquet(a.imd)
    gp = g.pivot_table(index="ym", columns=["lat", "lon"], values="rain_mm")
    gl = np.array(gp.columns.tolist())
    pts = shapely.points(gl[:, 1], gl[:, 0])
    for name, poly in states.items():
        w = shapely.area(shapely.intersection(cells, poly)) * cos
        w /= w.sum()
        out[name] = np.nansum(mm * w, axis=(1, 2))
        ins = shapely.contains(poly, pts) if poly.area > 0.3 else shapely.dwithin(poly, pts, 0.25)
        if ins.any():
            imd[name] = gp.values[:, ins].mean(axis=1)
    r = pd.DataFrame(out, index=t)
    i = pd.DataFrame(imd, index=gp.index)

    def pct(d, base):
        n = d.loc[base].groupby(d.loc[base].index.str[5:]).mean()
        return d / n.reindex(d.index.str[5:]).values * 100

    common = r.index.intersection(i.index)
    season = [m for m in common if m[5:] in ("06", "07", "08", "09")]
    a1, b1 = pct(r.loc[common], common), pct(i.loc[common], common)
    big = [s for s in states if s in i and states[s].area > 3]
    cc = {s: np.corrcoef(a1.loc[season, s], b1.loc[season, s])[0, 1] for s in big}
    print("agreement with gauges, monsoon months, correlation of % of normal:")
    print({k: round(v, 2) for k, v in sorted(cc.items(), key=lambda x: -x[1])})
    area = pd.Series({s: states[s].area * np.cos(np.deg2rad(states[s].centroid.y)) for s in states})
    na = (r * area).sum(axis=1) / area.sum()
    ni = (i[big] * area[big]).sum(axis=1) / area[big].sum()
    for y in range(2015, 2027):
        k = [f"{y}-{m:02d}" for m in range(6, 10)]
        base = pd.Series({yy: na.loc[[f"{yy}-{m:02d}" for m in range(6, 10)]].sum() for yy in range(1998, 2021)}).mean()
        print(y, "satellite", round(na.loc[k].sum()), f"({na.loc[k].sum() / base * 100:.0f}% of 1998-2020)", "gauges", round(ni.reindex(k).sum()) if y < 2026 else "-")

    # join: gauges where we have them, scaled satellite elsewhere
    joined = r.copy()
    mon = r.index.str[5:]
    for st in r:
        if st not in i:
            continue
        both = pd.DataFrame({"s": r.loc[common, st], "g": i.loc[common, st]}).dropna()
        k = both.groupby(both.index.str[5:]).sum()
        ratio = ((k.g + 5) / (k.s + 5)).clip(0.4, 2.5)
        joined[st] = r[st] * ratio.reindex(mon).values
        joined.loc[both.index, st] = both.g
        if st in OFFICIAL_2026:
            normal = sum(joined.loc[[f"{y}-{m}" for y in range(1998, 2026)], st].mean() for m in MONSOON)
            m26 = [f"2026-{m}" for m in MONSOON]
            joined.loc[m26, st] *= normal * (1 + OFFICIAL_2026[st] / 100) / joined.loc[m26, st].sum()
    joined.round(1).to_csv(ROOT / "data" / "rain_state_monthly.csv", index_label="ym")


if __name__ == "__main__":
    main()
