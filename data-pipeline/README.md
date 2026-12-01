# data-pipeline (owner: M2)

Offline batch workflow: raw UCI workbook -> clean lines -> customer snapshots -> model -> CSV exports for M3.
Policy: `docs/data/data_policy.md`. Output format: `docs/data/output_contract.md`.

## Run it (from the repository root)
```bash
pip install -r data-pipeline/requirements.txt
# 1. put the workbook at data/raw/online_retail_II.xlsx  (never commit it)
python data-pipeline/clean.py        # a few minutes; writes data/processed/ and docs/data/data_quality_report.md
python data-pipeline/modeling.py     # about a minute; writes data-pipeline/exports/
pytest data-pipeline/tests -q        # unit tests (tiny hand-made data)
```

| File | Job |
|---|---|
| `config.py` | Every policy and setting in one place |
| `clean.py` | Load both worksheets, count what each rule removes, write cleaned lines |
| `features.py` | One row per customer per cutoff: features (before cutoff) + 90-day target (after) |
| `modeling.py` | Baselines + RandomForest, time-ordered evaluation, exports |
| `tests/` | Leakage, target window, zero-spend, cleaning-rule tests. `synthetic.py` makes FAKE data for dry runs only |

Add to `.gitignore`: `data/processed/`. Commit `exports/` only after reviewing the real numbers.
