# Private store intake and 90-day experiments

Use this offline command for one authorized export at a time. It uses the same feature columns and trainer as backend uploads. The [UCI rerun](model_evaluation_report.md) and [second-store benchmark](second_dataset_validation.md) remain separate. No registry is populated from the UCI benchmark, application workspaces or neighboring files.

## Commands

Run from the repository root after installing ml/requirements.txt.

```sh
python ml/src/retrain.py --input orders.csv --store-id shop_a --dry-run
python ml/src/retrain.py --input orders.csv --mapping mapping.json --store-id shop_a --validate-only
python ml/src/retrain.py --input orders.csv --mapping mapping.json --store-id shop_a --mode auto --compare
python ml/src/retrain.py --input separate.xlsx --store-id shop_b --mode independent
```

Use the same private output directory on subsequent runs. The default is the ignored ml/data/processed/retraining directory. Override it with --output pointing outside Git or under ml/data/processed. Protect both the registry and all run directories as private customer data. Reports can include local filenames and column names. Keep the original securely.

- A dry run reads the registry and computes eligibility without writing results. Validation alone stores an intake report without adding to history. New row counts in these modes describe proposed lines.
- Auto combines only the explicitly named store's previously accepted auto or reconciled history. An omitted store ID isolates the file. Independent mode never appends or supplies another run's history.
- Check the classification and trained fields in report.json. A successful CLI exit can indicate a completed quarantine. E means incompatible. D means insufficient support for a chronological evaluation. Valid D history can accumulate for future runs. B is independent training and A combines one store's history. This command does not assign external validation status to an unverified file.
- An exact or reordered file under the same store, mode and mapping returns the original report ID with zero new rows. A replay describes the original training status. No model is fitted again. Use --compare on the initial training run to include offline candidates and the frozen comparison.

## Mapping and scope

CSV, TSV, Excel XLSX/XLS, JSON record arrays and Parquet are supported. Use lossless text IDs. Leading zeros lost in an upstream numeric cell or scientific notation cannot be recovered. Use the zero-based header index for preambles and specify a single sheet for multi-sheet Excel files. CSV defaults to UTF-8 with BOM support, detects UTF-16 BOM and falls back to Windows-1252 on decoding errors in the sample. Specify encoding and delimiter for other exports.

Example mapping for an authorized line-level export with a known reporting currency

```json
{
  "customerId": "BuyerID",
  "invoiceId": "OrderID",
  "invoiceDate": "OrderDate",
  "amountMode": "line_total",
  "amountColumn": "NetAmount",
  "productColumn": "SKU",
  "currency": "EUR",
  "decimalSeparator": "."
}
```

Use currencyColumn for an explicit code column. No FX conversion is performed. Confirm a single denomination and the meaning of a line total before submitting data. For item quantities and unit prices use quantity_x_price with quantityColumn and unitPriceColumn. Never map a basket total repeated across items as a line total. For ambiguous dates specify dateFormat as day_first or month_first. ISO dates are preferable. Confirm that invoice identifiers beginning with C denote cancellations before using this policy. Such lines become non-positive. Negative amounts stay negative. An invoice must refer to one customer on one date. IDs must be stable across uploads. Multiple STORE_CODE values require explicit sharedStoreNamespace set to true only when one authorized business has common buyer and invoice keys across locations.

### Reconciliation

The SQLite registry records file and normalized SHA-256 digests, schema, store, processing time, row counts, policy and run metadata. History is a private compressed CSV per accepted snapshot. Complete invoice line multisets are compared with the last snapshot. Identical repeated lines within an invoice are retained. Entire matching invoices are skipped. Auto rejects a batch containing a conflicting or partial invoice.

Only for a confirmed correction, supply every line of each affected invoice and run --mode reconcile with the existing --store-id. Matching invoice, customer and date are mandatory for replacement. The latest complete incoming invoice replaces all old lines for that invoice. Other invoices remain intact. Prior snapshots stay available. Omitting a line from a replacement removes that line, so never send partial corrections. Inconsistent keys or rejected source rows prevent replacement. There is no automatic deletion of absent invoices.

### Training and assessment

A minimum span of 300 elapsed days and at least 20 repeat buyers are screening criteria. A gap of 90 days or more blocks training. These checks cannot prove that every trading day was supplied. Confirm source coverage, returns, time zone and business identity independently. Never treat absent exports as zero activity. Review exclusions before accepting partial records.

The trainer builds historical features before each cutoff and signed targets in the next 90 days. It tunes on earlier validation periods, evaluates the test cohort, then refits for forecasting. It requires at least 20 training observations and 15 customers in both validation and test. The CLI retains no short-history fallback as a candidate. It fully retrains the forest from the accepted history. Neither incremental updates nor warm starts are used.

Report JSON contains split metrics for the forest, Ridge, BG/NBD with Gamma-Gamma and naive baselines, tuning trials, segment errors, rolling windows where supported, bias, interval coverage, bootstrap results and feature importance. Markdown contains aggregate charts. Compare mode adds gradient boosting and the two-step purchase and spend model. Training time includes evaluation. Snapshot bytes measure the feature table, not total process memory.

A direct comparison requires an earlier frozen forecast with an identical start date, population, currency and historical inputs. For example, append exactly 90 newly observed days after an earlier forecast. A correction to earlier history invalidates this comparison. Improvement percentages are calculated only for positive previous MAE and RMSE. Review absolute changes in rank, bias and R² separately. Investigate persistent validation-to-test deterioration, refund groups and new windows before recommending any model. A single window cannot establish generalization.

For trained runs, candidate.joblib follows the backend model bundle structure. The CLI verifies predictions after reloading its own freshly produced file. Never load untrusted artifacts. The forecast.csv file supplies future matched comparisons. No command changes the published UCI exports, imports records to the backend or deploys a candidate.

See the [week 200607 assessment](week_200607_assessment.md) for a quarantined example.
