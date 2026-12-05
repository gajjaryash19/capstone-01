# Backend (Member 3)

FastAPI analytics API backed by SQLAlchemy and Alembic. Pipeline artifact imports are
transactional and support exact reruns. Once a customer snapshot or model run has been
published, changed metrics, predictions, run metadata, or evaluation results are rejected;
publish changed outputs under a new model-run ID.

The evaluation response reports percentage improvement only for measured test-set MAE and
RMSE comparisons with an observed baseline. Other metrics remain available as split
metrics, but do not receive an improvement percentage.

Run the backend tests from the repository root with `python -m pytest -q`.
