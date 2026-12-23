import sqlite3
from contextlib import closing

import pandas as pd
import pytest

from retrain import process


def submit(tmp_path, invoices, **kwargs):
    path = tmp_path / "orders.csv"
    path.write_text("BuyerID,Invoice,OrderDate,Sales,Currency\n" + "".join(
        f"001,{inv},2024-02-0{inv},{amount},USD\n" for inv, amount in invoices
    ))
    return process(path, output=tmp_path / "local", **kwargs)


def test_registry_replay_overlap_corrections_and_store_isolation(tmp_path):
    out = tmp_path / "local"
    rows = [(1, 10), (1, 10), (2, -1)]
    one = submit(tmp_path, rows, store_id="A")
    assert one["classification"] == "D"
    assert one["history_signed_revenue"] == 19
    renamed = tmp_path / "renamed.csv"
    renamed.write_bytes((tmp_path / "orders.csv").read_bytes())
    duplicate = process(renamed, output=out, store_id="A")
    assert duplicate["replay"] == "file_hash" and duplicate["new_rows"] == 0
    assert submit(tmp_path, rows[::-1], store_id="A")["replay"] == "normalized"
    second = submit(tmp_path, [(2, -1), (3, 11)], store_id="A")
    assert second["new_rows"] == 1 and second["history_signed_revenue"] == 30
    assert second["overlap_lines"] == 1 and second["shared_customers"] == 1
    conflict = submit(tmp_path, [(1, 15)], store_id="A")
    assert conflict["classification"] == "E" and conflict["new_rows"] == 0
    assert submit(tmp_path, [(1, 15)], store_id="B")["history_signed_revenue"] == 15
    assert submit(tmp_path, [(4, 3)], store_id="A")["history_signed_revenue"] == 33
    with closing(sqlite3.connect(out / "registry.sqlite3")) as db:
        assert db.execute("SELECT count(*) FROM runs WHERE history=1").fetchone()[0] == 4


def test_validation_and_dry_run_do_not_accept_history(tmp_path):
    rows = [(1, 10)]
    submit(tmp_path, rows, dry_run=True)
    assert not (tmp_path / "local").exists()
    submit(tmp_path, rows, validate_only=True, store_id="A")
    report = submit(tmp_path, rows, store_id="A")
    assert report["previous_rows"] == 0
    path = tmp_path / "local" / report["dataset_id"] / "history.csv.gz"
    df = pd.read_csv(path)
    df["line_revenue"] = 20
    df.to_csv(path, index=False)
    with pytest.raises(ValueError, match="fingerprint"):
        submit(tmp_path, [(2, 3)], store_id="A")


def test_confirmed_complete_correction_replaces_entire_invoice_and_preserves_parent(tmp_path):
    with pytest.raises(ValueError, match="existing store history"):
        submit(tmp_path, [(1, 10)], store_id="A", mode="reconcile")
    parent = submit(tmp_path, [(1, 10), (1, 10), (2, -1)], store_id="A")
    changes = [(1, 11), (2, -1), (3, 5)]
    update = submit(tmp_path, changes, store_id="A", mode="reconcile")
    assert update["parent"] == parent["dataset_id"]
    assert update["history_signed_revenue"] == 15 and update["history_rows"] == 3
    assert update["corrected_invoices"] == 1 and update["replaced_rows"] == 2
    assert update["new_invoices"] == 1 and update["overlap_lines"] == 1
    assert submit(tmp_path, changes, store_id="A", mode="reconcile")["new_rows"] == 0
    assert submit(tmp_path, [(4, 7)], store_id="A")["history_signed_revenue"] == 22
    original = tmp_path / "local" / parent["dataset_id"] / "history.csv.gz"
    assert pd.read_csv(original).line_revenue.sum() == 19
    source = tmp_path / "collision.csv"
    source.write_text("CustomerID,Invoice,Date,Revenue,Currency\nOther,1,20240201,1,USD\n")
    blocked = process(source, store_id="A", mode="reconcile", output=tmp_path / "local")
    assert blocked["classification"] == "E"
