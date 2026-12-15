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
| `modeling.py` | Three baselines + RandomForest, fixed time split and supplementary rolling-origin evaluation, exports |
| `tests/` | Leakage, target window, zero-spend, cleaning-rule tests. `synthetic.py` makes FAKE data for dry runs only |

The attached workbook may be stored locally at `data/raw/online_retail_II.xlsx`; raw/processed data and fitted model binaries are ignored by Git. The cleaner can also read an external workbook path with `--input`. Review generated reports and exports before sharing or committing them. See `docs/data/data_policy.md` and `docs/data/output_contract.md` for the proposed rules and M3 handoff.

## Status and manual remaining work

The committed exports and evaluation report are measured artifacts from a previously
provided UCI workbook, not demo-generated numbers, but their cleaning policy is still
proposed and they are not approved production data. The original workbook is not included
in this checkout or the M2 package, so those results cannot be regenerated here.

Before calling the outputs official, M1/M2/M3 must approve the cleaning rules (including
returns, duplicate/non-product handling, and cutoffs) and review both the fixed test
window and supplementary rolling-origin metrics. Keep the workbook local, then rerun the
documented clean/model commands and review regenerated artifacts. Rolling-origin outputs
are kept separate from the current M3 importer split contract.
