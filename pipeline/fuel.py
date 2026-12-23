"""Diesel and cooking gas at Delhi, monthly means from dated price changes.

Diesel: PPAC, "RSP of petrol and diesel at Delhi up to 15.6.2017" and the daily
metro table from 16.6.2017. LPG: PPAC, domestic 14.2 kg cylinder, Delhi.
"""
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
END = "2026-12-22"


def monthly(changes):
    s = changes.set_index(pd.to_datetime(changes.d)).p.sort_index()
    daily = s.reindex(pd.date_range(s.index[0], END, freq="D"), method="ffill")
    return daily


def main():
    diesel = pd.concat([pd.read_csv(RAW / "diesel_delhi_ppac_2009_2017.csv"),
                        pd.read_csv(RAW / "diesel_delhi_ppac_2017_2026.csv")])
    dd, ll = monthly(diesel), monthly(pd.read_csv(RAW / "lpg_delhi_ppac.csv"))
    # Fiscal-year means that the petroleum ministry gave parliament (AU1875, July 2025).
    official = {2018: (68.22, None), 2019: (65.78, None), 2020: (73.58, 650.80), 2021: (87.42, 866.85),
                2022: (90.58, 1038.70), 2023: (89.53, 979.23), 2024: (87.64, 803.00)}
    for fy, (d, l) in official.items():
        w = slice(f"{fy}-04-01", f"{fy + 1}-03-31")
        got = dd[w].mean(), ll[w].mean() if l else None
        print(f"FY{fy}: diesel {got[0]:.2f} vs official {d:.2f}" + (f" | gas {got[1]:.2f} vs {l:.2f}" if l else ""))
        assert abs(got[0] - d) < 0.35, fy
        assert l is None or abs(got[1] - l) < 6, fy
    out = pd.DataFrame({"diesel": dd.resample("MS").mean(), "lpg": ll.resample("MS").mean()}).loc["2010-01":]
    out.index = out.index.strftime("%Y-%m")
    out.round(2).to_csv(ROOT / "data" / "fuel_monthly.csv", index_label="ym")
    print(out.tail(9).round(2).to_string())


if __name__ == "__main__":
    main()
