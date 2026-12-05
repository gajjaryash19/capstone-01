# data-pipeline (owner: M2)

Offline batch workflow: raw UCI workbook -> clean lines -> customer snapshots -> model -> CSV and JSON exports for M3.
The cleaning policy and handoff contract are **proposed**; M1/M3 approval is required before treating results as official or importing them.

## Run it (from the repository root)
```bash
pip install -r data-pipeline/requirements.txt
# 1. put the workbook at data/raw/online_retail_II.xlsx  (never commit it)
python data-pipeline/clean.py --input data/raw/online_retail_II.xlsx
python data-pipeline/modeling.py     # writes data-pipeline/exports/
pytest data-pipeline/tests -q        # unit tests use tiny synthetic data
```

| File | Job |
|---|---|
| `config.py` | Every policy and setting in one place |
| `clean.py` | Load both worksheets, count what each rule removes, write cleaned lines |
| `features.py` | One row per customer per cutoff: features (before cutoff) + 90-day target (after) |
| `modeling.py` | Baselines + RandomForest, time-ordered evaluation, exports |
| `tests/` | Leakage, target window, zero-spend, cleaning-rule tests. `synthetic.py` makes FAKE data for dry runs only |

The attached workbook may be stored locally at `data/raw/online_retail_II.xlsx`; raw/processed data and fitted model binaries are ignored by Git. The cleaner can also read an external workbook path with `--input`. Review generated reports and exports before sharing or committing them. See `docs/data/data_policy.md` and `docs/data/output_contract.md` for the proposed rules and M3 handoff.
