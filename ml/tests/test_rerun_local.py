import json
import sys
from pathlib import Path

import pandas as pd
import pytest

PIPELINE_DIR = Path(__file__).resolve().parents[1] / "src"
if str(PIPELINE_DIR) not in sys.path:
    sys.path.insert(0, str(PIPELINE_DIR))

import config  # noqa: E402
import rerun_local  # noqa: E402


def test_find_workbook_path_raises_clear_instructions_when_missing(tmp_path, monkeypatch):
    monkeypatch.delenv("UCI_WORKBOOK_PATH", raising=False)
    monkeypatch.setattr(config, "RAW_XLSX", tmp_path / "missing_raw.xlsx")
    monkeypatch.setattr(rerun_local, "REPO_ROOT", tmp_path)

    with pytest.raises(FileNotFoundError, match="online_retail_II.xlsx"):
        rerun_local.find_workbook_path()


def test_find_workbook_path_resolves_explicit_and_env_paths(tmp_path, monkeypatch):
    wb = tmp_path / "online_retail_II.xlsx"
    wb.write_bytes(b"placeholder")

    assert rerun_local.find_workbook_path(str(wb)) == wb.resolve()

    monkeypatch.setenv("UCI_WORKBOOK_PATH", str(wb))
    assert rerun_local.find_workbook_path() == wb.resolve()


def test_verify_exports_validates_committed_exports():
    summary = rerun_local.verify_exports(config.EXPORT_DIR, require_extended=False)
    assert summary["files_verified"] == len(rerun_local.CORE_EXPORT_FILES)
    assert summary["customers"] > 0
    assert summary["predictions"] > 0
    assert summary["evaluation_rows"] > 0


@pytest.mark.filterwarnings("error:ExcelFile.parse is deprecated")
@pytest.mark.filterwarnings("error:obj.round has no effect")
def test_rerun_pipeline_executes_clean_and_modeling_on_local_xlsx(tmp_path, monkeypatch):
    wb_path = tmp_path / "online_retail_II.xlsx"
    rows = []
    dates = list(pd.date_range("2009-12-05", "2011-12-09", freq="21D"))
    if dates[-1] < pd.Timestamp("2011-12-09"):
        dates.append(pd.Timestamp("2011-12-09"))
    for idx in range(1, 25):
        for step, dt in enumerate(dates):
            rows.append(
                {
                    "Invoice": f"INV-{idx}-{step}",
                    "StockCode": f"SKU-{idx % 5}",
                    "Description": "Synthetic Item",
                    "Quantity": 2,
                    "InvoiceDate": dt.to_pydatetime(),
                    "Price": 15.0 + idx,
                    "Customer ID": 10000 + idx,
                    "Country": "United Kingdom",
                }
            )
    df = pd.DataFrame(rows)
    with pd.ExcelWriter(wb_path, engine="openpyxl") as writer:
        df.iloc[: len(df) // 2].to_excel(writer, sheet_name="Year 2009-2010", index=False)
        df.iloc[len(df) // 2 :].to_excel(writer, sheet_name="Year 2010-2011", index=False)

    processed_dir = tmp_path / "processed"
    export_dir = tmp_path / "exports"
    docs_dir = tmp_path / "docs_data"
    monkeypatch.setattr(config, "PROCESSED_DIR", processed_dir)
    monkeypatch.setattr(config, "CLEAN_LINES_CSV", processed_dir / "clean_lines.csv.gz")
    monkeypatch.setattr(config, "CLEAN_LINES_PARQUET", processed_dir / "clean_lines.parquet")
    monkeypatch.setattr(config, "EXPORT_DIR", export_dir)
    monkeypatch.setattr(config, "DOCS_DATA_DIR", docs_dir)

    def checkout_state():
        return {"code_commit": "abc123", "code_worktree_dirty": (docs_dir / "data_quality_report.md").exists()}

    monkeypatch.setattr(rerun_local.modeling, "_git_provenance", checkout_state)
    summary = rerun_local.rerun_pipeline(
        input_path=str(wb_path),
        generated_on="2026-12-18",
    )

    assert summary["files_verified"] == len(rerun_local.REQUIRED_EXPORT_FILES)
    assert summary["customers"] == 24
    rolling = pd.read_csv(export_dir / "rolling_origin_predictions.csv")
    assert set(rolling["cutoff_date"]) == {
        cutoff.date().isoformat() for cutoff in config.ROLLING_TEST_CUTOFFS
    }
    amounts = rolling.select_dtypes(include="float")
    assert not amounts.empty
    pd.testing.assert_frame_equal(amounts, amounts.round(2), check_exact=True)
    assert (docs_dir / "data_quality_report.md").is_file()
    assert (docs_dir / "model_evaluation_report.md").is_file()
    model_run = json.loads((export_dir / "model_run.json").read_text(encoding="utf-8"))
    assert model_run["generated_on"] == "2026-12-18"
    assert checkout_state()["code_worktree_dirty"]
    assert model_run["code_worktree_dirty"] is False
    assert model_run["code_commit"] == "abc123"
    assert model_run["policy_status"] == config.POLICY_STATUS
