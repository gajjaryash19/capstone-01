# ML Data Directory

This directory holds offline benchmark exports and instructions for obtaining the raw source dataset.

## Raw Dataset (Not Committed)

- **Name:** Online Retail II
- **Author:** Daqing Chen (2012)
- **Source:** UCI Machine Learning Repository — <https://archive.ics.uci.edu/dataset/502/online+retail+ii>
- **DOI:** `10.24432/C5CG6D`
- **License:** CC BY 4.0
- **Format:** Excel workbook (`online_retail_II.xlsx`, two worksheets: `Year 2009-2010` and `Year 2010-2011`, 1,067,371 raw rows)

The raw workbook and processed intermediate files are excluded by `.gitignore` to keep the repository lightweight and avoid committing large binary datasets. To regenerate the offline baseline exports locally:

1. Download `online_retail_II.xlsx` from the UCI Machine Learning Repository link above.
2. Save it to `ml/data/raw/online_retail_II.xlsx` (or pass `--input /path/to/online_retail_II.xlsx`).
3. Run from the repository root:

```bash
python ml/src/rerun_local.py
```

## Committed Baseline Exports (`ml/data/exports/`)

Small CSV and JSON output artifacts (5.45 MB total) generated from the verified `m2-rf-v2` UCI Online Retail II run (`2026-12-22`) are committed here so the backend database can be seeded immediately with `python -m backend.app.cli.seed` without requiring the raw Excel workbook. See [`../../docs/data/output_contract.md`](../../docs/data/output_contract.md) for the field-by-field contract.
