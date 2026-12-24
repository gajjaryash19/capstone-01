# Offline ML Pipeline (`ml/`)

Offline training, evaluation, and benchmark-export pipeline for the **Vyora** Customer Revenue Forecasting platform. The cleaning policy is **approved** (`m1-cleaning-policy-approved-v1`) and shared between `ml/` and `backend/` through the root `clv_core/` package.

> Offline training uses reproducible Python scripts in `ml/src/` instead of exploratory notebooks, so `ml/notebooks/` is intentionally omitted. Runtime `.joblib` model artifacts trained from live user CSVs are written to `MODEL_ARTIFACTS_DIR` (`data/model_artifacts/`, gitignored) rather than `ml/models/`.

## Structure

```text
ml/
├── README.md
├── requirements.txt
├── src/
│   ├── config.py                    # Cutoffs and paths referencing clv_core constants
│   ├── clean.py                     # Load UCI workbook, audit cleaning rules, write reports
│   ├── features.py                  # Leakage-free RFM snapshots delegating to clv_core.features
│   ├── modeling.py                  # Baselines, RF, GBR, TwoStep, rolling eval, gains/lift & sensitivity
│   ├── handoff.py                   # JSON handoff emitters matching docs/data/output_contract.md
│   ├── rerun_local.py               # End-to-end local runner + export verifier
│   ├── experiment.py                # Matched holdout model comparison helper
│   ├── intake.py                    # Private dataset intake & reconciliation CLI
│   ├── retrain.py                   # Scheduled/manual local retrain pipeline
│   └── validate_second_dataset.py   # Synthetic EU B2B EUR cross-business validation
├── data/
│   ├── README.md                    # UCI Online Retail II download & licensing instructions
│   └── exports/                     # Small committed baseline CSV/JSON exports (5.45 MB)
└── tests/                           # Leakage, cutoff, zero-spend, cleaning & rerun tests
```

## Run It (from the repository root)

```bash
pip install -r ml/requirements.txt

# 1. Place the UCI Online Retail II workbook at ml/data/raw/online_retail_II.xlsx (never commit it)
#    See ml/data/README.md for source & CC BY 4.0 license details.

# 2. Run cleaning, training, export generation, and verification in one command:
python ml/src/rerun_local.py
python ml/src/rerun_local.py --input path/to/online_retail_II.xlsx --verify-db-import

# Individual steps:
python ml/src/clean.py --input ml/data/raw/online_retail_II.xlsx
python ml/src/modeling.py
python ml/src/validate_second_dataset.py

# Unit tests (uses tiny synthetic data; run with -o addopts="" if pytest-cov is not installed):
python -m pytest ml/tests -q
```

See [`../docs/data/data_policy.md`](../docs/data/data_policy.md), [`../docs/data/model_card.md`](../docs/data/model_card.md), and [`../docs/data/output_contract.md`](../docs/data/output_contract.md) for policy and contract details.

## Committed Exports Note

The files in `ml/data/exports/` contain the 22 December 2026 UCI Online Retail II benchmark (`m2-rf-v2`, approved M1 cleaning policy). See the [evaluation report](../docs/data/model_evaluation_report.md) for the three candidate models, baselines, rolling results and cleaning sensitivity. Keep the original workbook outside Git. Online CSV uploads use the shared `clv_core/` package through `backend/app/worker.py`.
