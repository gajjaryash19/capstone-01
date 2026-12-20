# data-pipeline (owner: M2)

Offline batch workflow: raw UCI workbook -> audited clean lines -> customer snapshots -> model and baseline evaluation -> CSV and JSON exports.
The cleaning policy is **approved** (`m1-cleaning-policy-approved-v1`) and shared between `data-pipeline/` and `backend/` through the root `clv_core/` package.

## Run it (from the repository root)
```bash
pip install -r data-pipeline/requirements.txt
# 1. put the workbook at data/raw/online_retail_II.xlsx  (never commit it)
# 2. run everything in one command (cleans, trains, writes data-pipeline/exports/, verifies files):
python data-pipeline/rerun_local.py
# Or pass an explicit local workbook path / optional DB dry-run check:
python data-pipeline/rerun_local.py --input path/to/online_retail_II.xlsx --verify-db-import

# Individual steps are also supported:
python data-pipeline/clean.py --input data/raw/online_retail_II.xlsx
python data-pipeline/modeling.py     # writes data-pipeline/exports/
pytest data-pipeline/tests -q        # unit tests use tiny synthetic data
```

| File | Job |
|---|---|
| `config.py` | Every policy and setting in one place |
| `clean.py` | Load both worksheets, count what each rule removes, write cleaned lines |
| `features.py` | One row per customer per cutoff: features (before cutoff) + 90-day target (after) |
| `modeling.py` | Three baselines, Random Forest, Gradient Boosting, two-step buy/spend, rolling evaluation, gains/lift, and cleaning sensitivity |
| `tests/` | Leakage, target window, zero-spend, cleaning-rule tests. `synthetic.py` makes FAKE data for dry runs only |

The workbook stays local; raw/processed data and fitted model binaries are ignored by Git. The cleaner accepts an external workbook path with `--input`. Only public UCI or synthetic data may be processed until the two-user isolation test, deletion endpoint, HTTPS, backups, and retention controls are live. Review generated reports and exports before sharing them. See `docs/data/data_policy.md`, `docs/data/model_card.md`, and `docs/data/output_contract.md`.

## Status and manual remaining work

The committed exports and evaluation report are measured historical artifacts from a previously provided UCI workbook, not demo-generated numbers; `clv_core/config.py` and `data-pipeline/exports/` now carry `policy_status = "approved"`. The original workbook is not committed to Git, so regenerating full UCI exports requires placing `online_retail_II.xlsx` locally.

Online-uploaded CSV workspaces execute the exact same `clv_core` cleaning, RFM feature snapshot, and Random Forest model logic live inside the backend.
