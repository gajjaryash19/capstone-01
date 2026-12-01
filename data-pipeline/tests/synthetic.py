"""Fake data shaped like UCI Online Retail II, for tests and dry runs.

NOT real data: never use it for results or screenshots.

    python data-pipeline/tests/synthetic.py data/raw/online_retail_II.xlsx
"""
import sys

import numpy as np
import pandas as pd

START = pd.Timestamp("2009-12-01 08:00")
END = pd.Timestamp("2011-12-09 12:50")


def make_lines(n_customers=2500, seed=0):
    rng = np.random.default_rng(seed)
    rows = []
    invoice_no = 500000
    total_days = (END - START).days
    for cid in range(12000, 12000 + n_customers):
        first = START + pd.Timedelta(days=int(rng.integers(0, total_days - 20)))
        rate = rng.gamma(2.0, 0.01)                      # orders per day
        t = first
        while t < END:
            invoice_no += 1
            n_lines = int(rng.integers(1, 7))
            cancelled = rng.random() < 0.03
            for _ in range(n_lines):
                qty = int(rng.integers(1, 25))
                price = float(np.round(rng.lognormal(1.0, 0.5), 2))
                rows.append({
                    "Invoice": f"C{invoice_no}" if cancelled else str(invoice_no),
                    "StockCode": str(int(rng.integers(10000, 10400))),
                    "Description": "ITEM", "Quantity": -qty if cancelled else qty,
                    "InvoiceDate": t, "Price": price, "Customer ID": float(cid), "Country": "United Kingdom",
                })
            t = t + pd.Timedelta(days=float(rng.exponential(1 / max(rate, 1e-3))), hours=1)
    df = pd.DataFrame(rows)
    # sprinkle in the known data problems
    n = len(df)
    guest = df.sample(frac=0.15, random_state=1).copy()
    guest["Customer ID"] = np.nan
    guest["Invoice"] = guest["Invoice"].map(
        lambda s: ("C" + str(int(s[1:]) + 100000)) if s.startswith("C") else str(int(s) + 100000)
    )
    zero = df.sample(frac=0.005, random_state=2).copy(); zero["Price"] = 0.0
    post = df.sample(frac=0.01, random_state=3).copy(); post["StockCode"] = "POST"
    dups = df.sample(frac=0.01, random_state=4).copy()
    out = pd.concat([df, guest, zero, post, dups], ignore_index=True)
    return out.sort_values("InvoiceDate").reset_index(drop=True)


def write_workbook(path, **kwargs):
    df = make_lines(**kwargs)
    split = pd.Timestamp("2010-12-09")
    with pd.ExcelWriter(path) as xl:
        df[df["InvoiceDate"] < split].to_excel(xl, sheet_name="Year 2009-2010", index=False)
        df[df["InvoiceDate"] >= split].to_excel(xl, sheet_name="Year 2010-2011", index=False)


if __name__ == "__main__":
    target = sys.argv[1] if len(sys.argv) > 1 else "synthetic_online_retail_II.xlsx"
    write_workbook(target)
    print("wrote", target)
