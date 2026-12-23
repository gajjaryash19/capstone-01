# Data, Policy & Model Documentation (`docs/data/`)

Governance rules, data dictionaries, cleaning audits, model evaluation reports, and intake documentation for the shared `clv_core/` analytics engine and offline `ml/` benchmark pipeline.

> **Generated files note:** `ml/src/clean.py` and `ml/src/modeling.py` write `data_quality_report.md`, `data_quality_report.csv`, `data_dictionary.csv`, and `model_evaluation_report.md` directly into this directory.

## Documents

| File | Description |
|---|---|
| [data_policy.md](data_policy.md) | Approved M1 transaction cleaning policy (`m1-cleaning-policy-approved-v1`), cutoffs & sensitivity rules |
| [data_dictionary.csv](data_dictionary.csv) | Field-level source and engineered feature definitions |
| [data_quality_report.md](data_quality_report.md) | Cleaning-rule row counts and signed GBP revenue audit on UCI *Online Retail II* |
| [data_quality_report.csv](data_quality_report.csv) | Machine-readable cleaning-rule impact table |
| [model_card.md](model_card.md) | Model card for the 90-day signed net-revenue forecast (`intended use`, limitations, risks) |
| [model_evaluation_report.md](model_evaluation_report.md) | Measured validation, test, rolling-origin, gains/lift, and cleaning-sensitivity results (`m2-rf-v2`) |
| [output_contract.md](output_contract.md) | CSV & JSON export schema and backend M3 importer field mapping (`ml/data/exports/`) |
| [M2_WORK_SUMMARY.md](M2_WORK_SUMMARY.md) | Summary of M2 data cleaning, modeling, provenance, and verification work |
| [second_dataset_validation.md](second_dataset_validation.md) | Cross-business synthetic EUR B2B (`F-46`) and simulated grocery benchmark results |
| [dataset_intake.md](dataset_intake.md) | Private store CSV intake and isolated retraining CLI guide (`ml/src/retrain.py`) |
| [week_200607_assessment.md](week_200607_assessment.md) | Example quarantine/rejection audit for damaged `transactions_200607.csv` input |

---

[← Documentation Home](../README.md) · [ML Pipeline README](../../ml/README.md)
