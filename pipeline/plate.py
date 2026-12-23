"""How much of each thing is on the plate, and does the plate match Crisil?

Crisil publishes the monthly cost of a home-cooked veg thali, but not its
recipe. In its notes it sometimes says what share of the cost one ingredient
was. Share x plate cost / retail price = grams. Only those published shares,
plus one anchor month (October 2023) for the leftover, set the recipe. Every
other month of the Crisil series is then a real test.
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
CRISIL = dict(zip(pd.period_range("2023-08", "2026-08", freq="M").astype(str), [
    34.0, 28.1, 27.7, 30.5, 29.7, 28.0, 27.5, 27.3, 27.4, 27.8, 29.4, 32.6, 31.2, 31.3, 33.3, 32.7, 31.6,
    28.7, 27.2, 26.6, 26.3, 26.2, 27.1, 28.1, 29.1, 28.1, 27.8, 28.4, 29.1,
    28.5, 27.2, 26.8, 26.7, 27.4, 28.4, 29.1, 29.5]))
ANCHOR = "2023-10"


def recipe(p, f):
    g = {}
    share = lambda item, ym, s: s * CRISIL[ym] / p.loc[ym, item] * 1000
    g["rice"] = share("rice", "2024-01", 0.12)
    g["tur"] = np.mean([share("tur", m, 0.09) for m in ("2023-10", "2023-12", "2024-01")])
    g["onion"] = share("onion", "2023-10", 0.10)
    g["tomato"] = share("tomato", "2024-08", 0.14)
    g["potato"] = (0.24 * CRISIL["2024-12"] - g["tomato"] * p.loc["2024-12", "tomato"] / 1000) / p.loc["2024-12", "potato"] * 1000
    g["lpg"] = 0.14 * CRISIL["2023-10"] / (f.loc["2023-10", "lpg"] / 14.2) * 1000
    g["mustard"] = 5.0          # with spices, "less than 5%" of the plate
    g["atta"] = 90.0            # three home rotis of about 30 g flour each
    known = cost(g, p, f).loc[ANCHOR].sum()
    g["milk"] = (CRISIL[ANCHOR] - known) / p.loc[ANCHOR, "milk"] * 1000   # curd, salad, spices: everything left over
    return {k: round(float(v), 1) for k, v in g.items()}


def cost(g, p, f):
    c = pd.DataFrame({k: p[k] * v / 1000 for k, v in g.items() if k != "lpg"})
    c["lpg"] = f["lpg"] / 14.2 * g["lpg"] / 1000
    return c


if __name__ == "__main__":
    p = pd.read_csv(ROOT / "data/prices_monthly.csv", index_col=0)
    f = pd.read_csv(ROOT / "data/fuel_monthly.csv", index_col=0)
    g = recipe(p, f)
    c = cost(g, p, f)
    t = c.sum(axis=1, min_count=c.shape[1])
    s = pd.Series(CRISIL)
    used = {"2023-10", "2024-01", "2023-12", "2024-08", "2024-12"}
    test = [m for m in s.index if m not in used]
    e = t[test] - s[test]
    print("recipe grams", g)
    print(f"{len(test)} unused months: mean error {e.mean():+.2f}, typical miss {e.abs().mean():.2f} rupees, "
          f"worst {e.abs().max():.2f} ({e.abs().idxmax()}), correlation {np.corrcoef(t[test], s[test])[0, 1]:.3f}")
    print(pd.DataFrame({"ours": t[s.index].round(1), "crisil": s}).T.to_string())
    (ROOT / "data/recipe.json").write_text(json.dumps({"grams": g, "crisil": CRISIL, "used": sorted(used),
        "mae": round(float(e.abs().mean()), 2), "corr": round(float(np.corrcoef(t[test], s[test])[0, 1]), 3)}, indent=1))
    c.assign(total=t).round(3).to_csv(ROOT / "data/plate_monthly.csv")
