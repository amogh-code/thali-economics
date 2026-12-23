"""One monthly retail price per ingredient and zone, January 2010 to December 2026.

All four inputs are the same government price desk (Department of Consumer Affairs),
saved by different people at different times:
  A. daily city prices 2010-2021, archived by IIT Delhi (ICTD-IITD/Commodity_Analysis)
  B. monthly city prices January 2022 to July 2023, World Food Programme via HDX
  C. monthly zone prices, World Food Programme via HDX, used for August 2023 only
     (later months repeat old values: Nov and Dec 2024, Apr, Jul and Aug 2026)
  D. the daily price sheet itself, 20 August 2023 onwards, archived in
     elseasama/OpenDataChennai
The national figure is the plain mean over cities, the department's own definition.
It reproduces the ingredient prices quoted by the benchmark (Crisil's Roti Rice Rate)
to about a rupee; averaging zones first does not. Zone means are kept alongside.
"""
import argparse
import glob
import os
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
A = {"Rice": "rice", "Wheat": "wheat", "Atta (Wheat)": "atta", "Gram Dal": "gram", "Tur/Arhar Dal": "tur",
     "Tur/ Arhar Dal": "tur", "Urad Dal": "urad", "Moong Dal": "moong", "Masoor Dal": "masoor", "Milk @": "milk",
     "Groundnut Oil (Packed)": "groundnut", "Ground- nut Oil *": "groundnut", "Mustard Oil (Packed)": "mustard",
     "Must- ard Oil *": "mustard", "Soya Oil (Packed)": "soy", "Soya Oil *": "soy", "Sunflower Oil (Packed)": "sunflower",
     "Sun- flower Oil *": "sunflower", "Palm Oil (Packed)": "palm", "Palm Oil *": "palm", "Potato": "potato",
     "Onion": "onion", "Tomato": "tomato"}
B = {"Rice": "rice", "Wheat": "wheat", "Wheat flour": "atta", "Lentils": "tur", "Lentils (urad)": "urad",
     "Lentils (moong)": "moong", "Lentils (masur)": "masoor", "Milk (pasteurized)": "milk", "Oil (groundnut)": "groundnut",
     "Oil (mustard)": "mustard", "Oil (soybean)": "soy", "Oil (sunflower)": "sunflower", "Oil (palm)": "palm",
     "Potatoes": "potato", "Onions": "onion", "Tomatoes": "tomato"}
ZONES = {"North Zone": "N", "South Zone": "S", "East Zone": "E", "West Zone": "W", "North East Zone": "NE", "North-East Zone": "NE"}
STATE_ZONE = {"Delhi": "N", "Haryana": "N", "Punjab": "N", "Himachal Pradesh": "N", "Uttar Pradesh": "N", "Rajasthan": "N",
              "Jammu and Kashmir": "N", "Uttarakhand": "N", "Uttaranchal": "N", "Chandigarh": "N",
              "Maharashtra": "W", "Gujarat": "W", "Madhya Pradesh": "W", "Chhattisgarh": "W", "Goa": "W",
              "Bihar": "E", "West Bengal": "E", "Orissa": "E", "Odisha": "E", "Jharkhand": "E", "Andaman and Nicobar": "E",
              "Kerala": "S", "Karnataka": "S", "Tamil Nadu": "S", "Andhra Pradesh": "S", "Telangana": "S", "Puducherry": "S",
              "Assam": "NE", "Manipur": "NE", "Mizoram": "NE", "Nagaland": "NE", "Tripura": "NE", "Meghalaya": "NE",
              "Sikkim": "NE", "Arunachal Pradesh": "NE"}


def read_daily(folder):
    rows = []
    for f in sorted(glob.glob(os.path.join(folder, "20*.csv"))):
        t = open(f, encoding="utf-8", errors="replace").read()
        if "=======" in t:  # the archive was committed with merge markers around the real rows
            t = t.split("=======", 1)[1].split(">>>>>>>", 1)[0]
        lines = [x for x in t.splitlines() if x.strip()]
        if len(lines) < 3:
            continue
        head = [h.strip() for h in lines[0].split(",")]
        for line in lines[1:]:
            p = line.split(",")
            if len(p) != len(head) or p[0].strip().endswith(" Price"):
                continue
            for h, v in zip(head[1:], p[1:]):
                try:
                    x = float(v)
                except ValueError:
                    continue
                if x > 0 and h in A:
                    rows.append((os.path.basename(f)[:7].replace("_", "-"), p[0].strip().upper(), A[h], x))
    d = pd.DataFrame(rows, columns=["ym", "city", "item", "price"])
    return d.groupby(["ym", "city", "item"]).price.median().reset_index()


def read_sheets(folder):
    """The department's own daily sheet: a header, then cities grouped under zone titles."""
    rows, zone_of = [], {}
    for f in sorted(glob.glob(os.path.join(folder, "20*.csv"))):
        lines = open(f, encoding="utf-8", errors="replace").read().splitlines()
        head = [h.strip() for h in lines[0].split(",")]
        cols = [(i, A[h]) for i, h in enumerate(head) if h in A]
        zone = None
        for line in lines[2:]:
            p = line.split(",")
            name = p[1].strip() if len(p) > 1 else ""
            if name.upper().endswith("ZONE"):
                zone = ZONES.get(name.title().replace("North-East", "North East"))
                continue
            if not zone or not name or len(p) != len(head):
                continue
            city = f"{p[0].strip()}/{name}".upper()
            zone_of[city] = zone
            for i, item in cols:
                try:
                    x = float(p[i])
                except ValueError:
                    continue
                if x > 0:
                    rows.append((os.path.basename(f)[:7], city, item, x))
    d = pd.DataFrame(rows, columns=["ym", "city", "item", "price"])
    d = d.groupby(["ym", "city", "item"]).price.median().reset_index()
    d["zone"] = d.city.map(zone_of)
    return d


def trim(d):
    """Drop typing errors: a city more than four times above or below that month's median."""
    med = d.groupby(["ym", "item"]).price.transform("median")
    bad = (d.price > 4 * med) | (d.price < med / 4)
    print(f"  dropped {bad.sum()} of {len(d)} city-months as typing errors")
    return d[~bad]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--daily", required=True, help="RetailFCA folder of ICTD-IITD/Commodity_Analysis")
    ap.add_argument("--wfp", required=True, help="folder with market-prices.csv and zone-prices.csv")
    ap.add_argument("--sheets", required=True, help="raw_data/cpi/csv of elseasama/OpenDataChennai")
    ap.add_argument("--centres", required=True, help="official centre to zone list")
    a = ap.parse_args()

    k = pd.read_csv(a.centres)
    zone = {str(c).strip().upper(): ZONES[z] for c, z in zip(k.centre_name, k.zone)}
    zone.update({"BILASPUR": "W", "HAMIRPUR": "N"})
    da = trim(read_daily(a.daily))
    da["zone"] = da.city.map(zone)
    assert da.zone.notna().all()

    m = pd.read_csv(os.path.join(a.wfp, "market-prices.csv"))
    m = m[m.pricetype.eq("Retail") & m.commodity.isin(B)].copy()
    m["item"], m["ym"], m["zone"] = m.commodity.map(B), m.date.str[:7], m.admin1.map(STATE_ZONE)
    print("  states without a zone:", sorted(m[m.zone.isna()].admin1.unique()))
    # WFP's "Lentils" is gram dal until 2018 and tur dal afterwards; only the tur years are usable.
    m = m[(m.item != "tur") | (m.ym >= "2019-08")]
    m = trim(m.rename(columns={"market": "city"})[["ym", "city", "item", "price", "zone"]].dropna())

    z = pd.read_csv(os.path.join(a.wfp, "zone-prices.csv"))
    z = z[z.commodity.isin(B)].copy()
    z["item"], z["ym"], z["zone"] = z.commodity.map(B), z.date.str[:7], z.zone.map(ZONES)

    ds = trim(read_sheets(a.sheets))
    ds = ds[ds.ym >= "2023-09"]  # the first sheet is from 20 August
    zd = ds.groupby(["ym", "item", "zone"]).price.mean()
    nat = pd.concat([da.groupby(["item", "ym"]).price.mean(), m.groupby(["item", "ym"]).price.mean(),
                     ds.groupby(["item", "ym"]).price.mean()], axis=1)
    nat.columns = ["a", "b", "d"]
    nat = nat.a.combine_first(nat.b).combine_first(nat.d)

    za = da.groupby(["ym", "item", "zone"]).price.mean()
    zb = m.groupby(["ym", "item", "zone"]).price.mean()
    zc = z[z.ym.eq("2023-08")].groupby(["ym", "item", "zone"]).price.mean()
    both = pd.concat({"a": za, "b": zb}, axis=1).dropna()
    r = np.log(both.b / both.a)
    print("  A against B, median gap by item (%):", (r.groupby("item").median() * 100).round(1).to_dict())
    c_all = z[z.ym.gt("2023-08")].groupby(["ym", "item", "zone"]).price.mean()
    both = pd.concat({"c": c_all, "d": zd}, axis=1).dropna()
    both = both[~both.index.get_level_values("ym").isin(["2024-11", "2024-12", "2026-04", "2026-07", "2026-08"])]
    r = np.log(both.d / both.c)
    print("  C against D, median gap by item (%):", (r.groupby("item").median() * 100).round(1).to_dict())
    allz = za.combine_first(zb).combine_first(zc).combine_first(zd).rename("price").reset_index()
    wide = allz.pivot_table(index=["item", "ym"], columns="zone", values="price")
    # August 2023 has only zone means; put it on the city-mean footing of its neighbours.
    zm = wide[["N", "S", "E", "W"]].mean(axis=1)
    near = [k for k in nat.index if k[1] in ("2023-06", "2023-07", "2023-09", "2023-10")]
    k = (nat.loc[near] / zm.loc[near]).groupby("item").mean()
    for item in k.index.intersection(zc.index.get_level_values("item")):
        nat.loc[(item, "2023-08")] = zm.loc[(item, "2023-08")] * k[item]
    nat = nat.sort_index().rename("IN")
    out = wide.join(nat).round(2).reset_index()
    out.to_csv(ROOT / "data" / "prices_zone_monthly.csv", index=False)
    n = nat.unstack("item").sort_index().loc["2010-01":]
    n = n[[c for c in ["rice", "atta", "wheat", "tur", "gram", "moong", "masoor", "urad", "onion", "tomato", "potato", "milk",
                       "mustard", "soy", "sunflower", "palm", "groundnut"] if c in n]]
    n.round(2).to_csv(ROOT / "data" / "prices_monthly.csv", index_label="ym")
    print(n.notna().sum().to_string(), n.index[0], n.index[-1], len(n))
    return n


if __name__ == "__main__":
    main()
