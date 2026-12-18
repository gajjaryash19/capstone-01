# M5 — Machine Learning v2

**Size:** L (3+ days)  
**Prerequisites:** M3, M4, and [TEAM_CONFIRMATION_CHECKLIST.md](../TEAM_CONFIRMATION_CHECKLIST.md) (especially items 1, 2, 5)  
**Master plan:** [PROJECT_PLAN_V2.md](../PROJECT_PLAN_V2.md)

## Specification
- **Target:** Signed net revenue in the next `horizon_days` (default `90`) after a cutoff date. Not lifetime value, not profit.
- **Features:** Only data before the cutoff (recency, frequency, monetary, trends over last 30/90/180 days, tenure, return rate, average order value).
- **Splits:** Time-ordered only. No random split. Rolling-origin backtest with 3+ windows. Final model refit on all data for the dashboard.
- **Models compared:** Zero baseline, last-period baseline, rate baseline, Random Forest, gradient boosting, linear, two-step model, optional classic benchmark.
- **Metrics:** MAE, RMSE, median absolute error, rank correlation, decile gains/lift, calibration by decile, range coverage, segment-wise errors.
- **Reporting rule:** Always show model next to best baseline; always show spread across windows.
- **Reproducibility:** Fixed seeds, saved params, saved `data_hash`, saved `code_version`.
- **Honest facts to communicate:** 56–66% of customers spend zero in the target window; most feature importance sits on recent spend (`rev_last_180d` ~55.6%); errors are largest for the highest-spend customers.

**Target success criteria (confirm with team):** Model beats best baseline on MAE in most backtest windows; top-decile revenue capture clearly above random; limitations page complete.

## Tasks
- [x] **F-34 (P0)** Keep baselines: `"last 90 days"` and `"average daily rate x horizon"`. Add `"predict zero"` baseline. *(Implemented & tested in `data-pipeline/modeling.py`; online `backend/app/ml/clv_trainer.py` unification awaits `F-07`.)*
- [x] **F-35 (P0)** Rolling-origin backtest with at least 3 time windows (not one season). Report mean and spread. *(Implemented in `data-pipeline/modeling.py:rolling_origin_backtest` & verified in `data-pipeline/tests/test_pipeline.py`; rerun on raw workbook pending.)*
- [ ] **F-36 (P0)** Add 2–3 candidate models: gradient boosting, a simple linear model, and a two-step model (will they buy? then how much?). *(Offline `data-pipeline/modeling.py` includes `GradientBoostingRegressor` & `TwoStepBuySpend`; simple linear candidate pending.)*
- [ ] **F-37 (P1)** Add a classic benchmark (BG/NBD + Gamma-Gamma style) for comparison only.
- [ ] **F-38 (P1)** Light hyperparameter tuning with time-based validation only. Record all trials.
- [ ] **F-39 (P1)** Replace rule-based churn with a trained `"will buy in next N days"` model (report AUC, PR-AUC, Brier score, calibration check) — **or** keep rules and explicitly label them `"rule-based score"`. *(Rule-based churn/p_active explicitly labeled `"Rule-based"` in UI & docs; binary classifier comparison/agreement open.)*
- [ ] **F-40 (P1)** Prediction range (`low`, `high`) per customer. Report empirical coverage (how often actual value falls inside).
- [ ] **F-41 (P1)** Business-friendly evaluation: *"If you contact the top 20% predicted customers, you reach X% of future revenue"* (gains/lift by decile) and rank correlation. *(`decile_gains` and `lift_vs_random` implemented & tested in `data-pipeline/modeling.py`; rank correlation & UI lift chart remain open.)*
- [ ] **F-42 (P1)** Statistical check on `"model beats baseline"` (bootstrap confidence interval on MAE difference).
- [ ] **F-43 (P1)** Per-customer explanations (top reasons) using permutation importance or similar (note shared credit across correlated features).
- [ ] **F-44 (P1)** Cold-start rule: customers with too little history show `"not enough history"`.
- [ ] **F-45 (P1)** Small-data mode with clear warning and lower-confidence label.
- [ ] **F-46 (P2)** Second real or synthetic dataset to verify generalization beyond one shop (optional unless team agrees).
- [ ] **F-47 (P2)** Drift check when a new upload arrives (compare against last run).
- [x] **F-48 (P1)** Write a **Model Card** (data, target, metrics, limits, intended use, not-for-use). *(`docs/data/model_card.md` drafted; update measurements after raw workbook rerun.)*
