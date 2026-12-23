"""Fit the engine and score it on years it has not seen.

For each food, how far is the price from today's price k months from now?
Three things are allowed to matter:
  season   the usual climb or fall at that time of year
  bounce   how far today's price already is above or below its own two-year normal
           (measured on every month, then scaled by how well it works from May)
  rain     each month's shortfall or excess, June-August and September-November,
           weighted by where the crop is grown
Rain effects are pulled towards zero by how uncertain they are (resampling whole
years, since a year has only one monsoon): effect x max(0, 1 - 1/t^2). A rain effect
that cannot be told apart from luck ends up as exactly zero.
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
FOODS = {"tomato": "tomato", "onion": "onion", "potato": "potato", "tur": "tur",
         "rice": "rice", "atta": "wheat", "mustard": "mustard", "milk": None}
KINDS = ("dryJJA", "wetJJA", "wetSON")
JJA, SON = (6, 7, 8), (9, 10, 11)
H = 12          # June .. May
BOOT = 200
rng = np.random.default_rng(7)

R = pd.read_csv(ROOT / "data/rain_state_monthly.csv", index_col=0)
P = pd.read_csv(ROOT / "data/prices_monthly.csv", index_col=0)
C = json.loads((ROOT / "data/crops.json").read_text())
MON = R.index.str[5:].astype(int)
base = R.loc["1998-01":"2025-12"]
NORMAL = base.groupby(base.index.str[5:].astype(int)).mean()
PEAK = NORMAL.max()
ANOM = (R - NORMAL.reindex(MON).values) / PEAK


def rain_index(crop):
    """Dry and wet months seen by one crop, as a share of each state's peak month."""
    out = pd.DataFrame(0.0, index=R.index, columns=KINDS)
    if crop is None:
        return out
    w = pd.Series(C[crop]["w"], dtype=float)
    w /= w.sum()
    a = ANOM[w.index]
    dry, wet = (-a).clip(lower=0) @ w, a.clip(lower=0) @ w
    out["dryJJA"] = dry * np.isin(MON, JJA)
    out["wetJJA"] = wet * np.isin(MON, JJA)
    out["wetSON"] = wet * np.isin(MON, SON)
    return out


def design(food):
    p = np.log(P[food])
    gap = p.shift(1) - p.shift(1).rolling(24, min_periods=12).mean()
    q = rain_index(FOODS[food]).reindex(P.index)
    m = pd.get_dummies(P.index.str[5:].astype(int)).astype(float).values
    X = np.column_stack([m, gap, q])
    Y = np.column_stack([p.shift(-k) - p.shift(1) for k in range(H)])
    return X, Y, P.index.str[:4].astype(int).values


def coefs(X, Y, keep):
    """bounce(k) and rain(kind, k) for k = 0..H-1, by least squares per horizon."""
    B = np.zeros((4, H))
    for k in range(H):
        o = keep & np.isfinite(X).all(1) & np.isfinite(Y[:, k])
        A = X[o]
        used = np.abs(A).sum(0) > 0
        b = np.zeros(X.shape[1])
        b[used] = np.linalg.solve(A[:, used].T @ A[:, used] + 1e-6 * np.eye(used.sum()), A[:, used].T @ Y[o, k])
        B[:, k] = b[12:]
    s = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 1, "edge"), [.25, .5, .25], "valid"), 1, B)
    return s


def boot_sd(X, Y, yr, years, n=BOOT):
    """Spread of the coefficients when whole years are redrawn, via per-year moments."""
    parts = []
    for y in years:
        row = []
        for k in range(H):
            o = (yr == y) & np.isfinite(X).all(1) & np.isfinite(Y[:, k])
            row.append((X[o].T @ X[o], X[o].T @ Y[o, k]))
        parts.append((np.array([r[0] for r in row]), np.array([r[1] for r in row])))
    G, g = np.array([p[0] for p in parts]), np.array([p[1] for p in parts])
    draws = rng.multinomial(len(years), np.ones(len(years)) / len(years), size=n)
    out = []
    for d in draws:
        A = np.tensordot(d, G, 1) + 1e-4 * np.eye(X.shape[1])
        b = np.linalg.solve(A, np.tensordot(d, g, 1)[..., None])[..., 0]
        out.append(b[:, 12:].T)
    s = np.array(out)
    s = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 1, "edge"), [.25, .5, .25], "valid"), 2, s)
    return s.std(0)


def fit(food, leave=None, full=False):
    X, Y, yr = D[food]
    keep = np.ones(len(yr), bool)
    if leave is not None:
        # a June-May run touches two calendar years
        lab = P.index.values
        keep = ~((lab >= f"{leave}-06") & (lab <= f"{leave + 1}-05"))
        # nor may an earlier month's target fall inside the hidden run
        Y = Y.copy()
        pos = np.arange(len(lab))
        hid = set(pos[~keep])
        for k in range(H):
            Y[[i for i in pos if i + k in hid], k] = np.nan
    years = [y for y in sorted(set(yr)) if y != leave]
    raw = coefs(X, Y, keep)
    sd = boot_sd(np.where(keep[:, None], X, np.nan), Y, yr, years)
    B = raw.copy()
    if FOODS[food]:
        t2 = (raw[1:] / np.maximum(sd[1:], 1e-9)) ** 2
        B[1:] = raw[1:] * np.maximum(0, 1 - 1 / np.maximum(t2, 1e-9))
    else:
        B[1:] = 0
    B[0] = np.minimum(raw[0], 0)     # a bounce only ever goes back towards normal
    B[0] *= may_scale(food, B, leave)
    # season = what is left, on average, over June starts
    rows = []
    for y in range(2011, 2027):
        if y == leave:
            continue
        s = start(food, y)
        if s is None:
            continue
        act, gap, q = s
        if leave is not None and y == leave - 1:
            act = act.copy()
        rows.append(act - (B[0] * gap + rain_part(B[1:], q)))
    season = np.nanmean(np.array(rows), 0)
    return (B, season, sd, raw) if full else (B, season)


def may_scale(food, B, leave):
    """How much of the bounce really shows up in runs that start in June (0 to 1)."""
    rows = [(start(food, y), y) for y in range(2011, 2027) if y != leave]
    act = np.array([r[0] - rain_part(B[1:], r[2]) for r, _ in rows])
    x = np.array([B[0] * r[1] for r, _ in rows])
    act, x = act - np.nanmean(act, 0), x - x.mean(0)
    ok = np.isfinite(act)
    return float(np.clip((act * x)[ok].sum() / max((x ** 2)[ok].sum(), 1e-9), 0, 1))


def rain_part(B, q):
    """q: months June..May x kinds. Each month's rain echoes forward."""
    out = np.zeros(H)
    for j in range(H):
        for i in range(3):
            if q[j, i]:
                out[j:] += q[j, i] * B[i, : H - j]
    return out


def start(food, y):
    lab = [f"{y + (5 + h) // 12}-{(5 + h) % 12 + 1:02d}" for h in range(H)]
    p = np.log(P[food])
    if f"{y}-05" not in p.index:
        return None
    hist = p.loc[:f"{y}-05"].iloc[-24:]
    act = p.reindex(lab).values - p[f"{y}-05"]
    q = RI[food].reindex(lab).fillna(0).values
    return act, p[f"{y}-05"] - hist.mean(), q


D = {f: design(f) for f in FOODS}
RI = {f: rain_index(c) for f, c in FOODS.items()}


def main():
    G = json.loads((ROOT / "data/recipe.json").read_text())
    fuel = pd.read_csv(ROOT / "data/fuel_monthly.csv", index_col=0)
    years = list(range(2012, 2027))
    foods, tests, err = {}, {str(y): {} for y in years}, {}
    for f in FOODS:
        B, season, sd, raw = fit(f, leave=2026, full=True)   # the page's engine never saw June 2026 on
        E, N, L = [], [], []
        for y in years:
            b, s = fit(f, leave=y)
            act, gap, q = start(f, y)
            pr = s + b[0] * gap + rain_part(b[1:], q)
            naive = s_naive(f, y)
            tests[str(y)][f] = [round(float(v), 4) for v in pr]
            E.append(act - pr); N.append(act - naive); L.append(act - (s_norain(f, y)))
        E, N, L = map(np.array, (E, N, L))
        sk = lambda a, b: 1 - np.nansum(a ** 2) / np.nansum(b ** 2)
        err[f] = np.sqrt(np.nanmean(E ** 2, 0))
        foods[f] = {"bounce": B[0].round(4).tolist(), "rain": {k: B[1 + i].round(4).tolist() for i, k in enumerate(KINDS)},
                    "season": season.round(4).tolist(), "sd": err[f].round(4).tolist(),
                    "seen": {k: round(float(RI[f][k].loc["2010":].groupby(RI[f].loc["2010":].index.str[:4]).sum().max()), 3) for k in KINDS},
                    "skill": round(float(sk(E, N)), 3), "skill_rain": round(float(sk(E, L)), 3)}
        print(f"{f:8s} skill over season-only {foods[f]['skill']:+.2f}, of which rain {foods[f]['skill_rain']:+.2f}",
              {k: np.array(v).round(2).tolist()[:8] for k, v in foods[f]["rain"].items()})
    # whole plate
    g = G["grams"]
    TE, TN, TF, TR = [], [], [], []
    for y in years:
        lab = [f"{y + (5 + h) // 12}-{(5 + h) % 12 + 1:02d}" for h in range(H)]
        a = sum(P[f].reindex(lab).values * g[f] / 1000 for f in FOODS)
        e = sum(P[f][f"{y}-05"] * np.exp(np.array(tests[str(y)][f])) * g[f] / 1000 for f in FOODS)
        n = sum(P[f][f"{y}-05"] * np.exp(s_naive(f, y)) * g[f] / 1000 for f in FOODS)
        fl = sum(P[f][f"{y}-05"] * g[f] / 1000 for f in FOODS)
        nr = sum(P[f][f"{y}-05"] * np.exp(s_norain(f, y)) * g[f] / 1000 for f in FOODS)
        TR.append(a - nr)
        TE.append(a - e); TN.append(a - n); TF.append(a - fl)
        print(y, "actual", np.round(a[[0, 2, 4, 6, 8, 11]], 1), "engine", np.round(e[[0, 2, 4, 6, 8, 11]], 1), "miss", np.nanmean(abs(a - e)).round(2), "season", np.nanmean(abs(a - n)).round(2))
    m = lambda v: round(float(np.nanmean(np.abs(v))), 2)
    print("plate (food only) typical miss: engine", m(TE), "without rain", m(TR), "season only", m(TN), "no change", m(TF))
    plate_sd = np.sqrt(np.nanmean(np.array(TE) ** 2, 0)).round(3).tolist()
    out = {"foods": foods, "tests": tests, "score": {"engine": m(TE), "norain": m(TR), "season": m(TN), "flat": m(TF)}, "plate_sd": plate_sd,
           "kinds": KINDS}
    (ROOT / "data/engine.json").write_text(json.dumps(out))


def s_naive(f, y):
    return np.nanmean([start(f, k)[0] for k in range(2011, 2027) if k != y], 0)


_nr = {}


def s_norain(f, y):
    """Same engine with rain switched off, for measuring what rain adds."""
    b, _ = fit(f, leave=y)
    rows = [start(f, k)[0] - b[0] * start(f, k)[1] for k in range(2011, 2027) if k != y]
    return np.nanmean(rows, 0) + b[0] * start(f, y)[1]


if __name__ == "__main__":
    main()
