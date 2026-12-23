import json

import pandas as pd
import pytest

from intake import prepare, read_source


def example():
    return pd.DataFrame({
        "Client_ID": ["001", "001", "001", "002"],
        "Order Number": ["0004", "0004", "C-8", "0010"],
        "Date": ["20240101", "20240101", "20240108", "20240201"],
        "Revenue": ["10", "10", "4", "-2"],
        "CurrencyCode": ["EUR"] * 4,
    })


def test_signed_amounts_repeats_and_missing_rows():
    data = example()
    data["Units"] = "3"
    clean, report = prepare(data, {})
    assert clean.customer_id.tolist() == ["001", "001", "001", "002"]
    assert clean.line_revenue.tolist() == [10, 10, -4, -2]
    assert report["exact_duplicates"] == 1
    assert report["signed_revenue"] == 14
    data.loc[0, "Date"] = ""
    data.loc[1, "Client_ID"] = ""
    data.loc[2, "Revenue"] = ""
    data.loc[3, "Order Number"] = ""
    clean, report = prepare(data, {})
    assert clean.empty and sum(report["rejection_counts"].values()) == 4


@pytest.mark.parametrize("ext", ["csv", "tsv", "xlsx", "json", "parquet"])
def test_formats(tmp_path, ext):
    frame = example()
    frame["Country"] = "España"
    path = tmp_path / ("records." + ext)
    if ext == "xlsx":
        frame.to_excel(path, index=False)
    elif ext == "parquet":
        frame.to_parquet(path, index=False)
    elif ext == "json":
        path.write_text(json.dumps(frame.to_dict("records")))
    else:
        frame.to_csv(path, index=False, sep=";" if ext == "csv" else "\t", encoding="cp1252")
    raw, _ = read_source(path, {})
    clean, _ = prepare(raw, {})
    assert clean.invoice.iloc[0] == "0004"
    assert clean.country.iloc[0] == "España"


def test_rejects_uncertain_grain_and_mixed_currency():
    data = example()
    with pytest.raises(ValueError, match="Missing mapped"):
        prepare(data, {"invoiceId": "absent"})
    for col in data:
        assert prepare(data.drop(columns=col), {})[0].empty
    assert prepare(data.iloc[:0], {})[0].empty
    assert prepare(data.rename(columns={"Revenue": "TotalAmount"}), {})[0].empty
    data.loc[1, "CurrencyCode"] = "USD"
    assert prepare(data, {})[0].empty


def test_quantity_price_and_corrupt_baskets():
    data = example().rename(columns={"Revenue": "UnitPrice"})
    data["Quantity"] = ["3", "-1", "2", "1"]
    clean, _ = prepare(data, {})
    assert clean.line_revenue.tolist() == [30, -10, -8]
    data["Order Number"] = "9.941E+14"
    clean, report = prepare(data, {})
    assert clean.empty and report["invalid_invoices"] == 4
