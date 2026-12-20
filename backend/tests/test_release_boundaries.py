"""Request, cache, export and admission boundaries."""
import csv
import io
from concurrent.futures import ThreadPoolExecutor
from datetime import date

import pytest
from fastapi.testclient import TestClient

from backend.app.core.cache import TTLCache
from backend.app.core.rate_limit import SlidingWindowRateLimiter
from backend.app.db.models import Customer, CustomerMetric
from backend.app.db.queries import ensure_workspace_and_dataset
from backend.app.main import app
from backend.app.services.customer_service import sanitize_csv_cell
from backend.tests.test_backend_contract import backend_db


def test_parallel_request_ids_and_invalid_id_replacement():
    def request(value):
        with TestClient(app) as client:
            result = client.get("/api/v1/customers", headers={"X-Request-ID": value})
            assert result.status_code == 401
            assert result.json()["error"]["requestId"] == result.headers["x-request-id"]
            return result.headers["x-request-id"]

    with ThreadPoolExecutor(max_workers=4) as pool:
        values = ["one", "two", "x" * 64, "x" * 65, "invalid id"]
        ids = list(pool.map(request, values))
    assert ids[:3] == values[:3]
    assert ids[3] != values[3] and ids[4] != values[4]
    assert len(set(ids)) == len(values)


def test_concurrent_burst_is_per_user_with_exact_reset():
    now = [1.0]
    limit = SlidingWindowRateLimiter(clock=lambda: now[0])

    def check(key):
        return limit.check_and_record(key, max_requests=3, window_seconds=5)

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(check, ["a"] * 12))
    assert results.count(None) == 3
    assert results.count(5) == 9
    assert check("b") is None
    now[0] = 5.99
    assert check("a") == 1
    now[0] = 6.0
    assert check("a") is None


def test_cache_refresh_at_capacity_preserves_other_dataset():
    now = [0]
    cache = TTLCache(clock=lambda: now[0], max_entries=2)
    a, b = ("a", "one"), ("b", "one")
    cache.set(a, 1, ttl_seconds=5)
    cache.set(b, 2, ttl_seconds=5)
    now[0] = 2
    cache.set(b, 3, ttl_seconds=5)
    assert cache.get(a, ttl_seconds=5) == 1
    now[0] = 5
    assert cache.get(a, ttl_seconds=5) is None
    assert cache.get(b, ttl_seconds=5) == 3
    cache.set(("b", "two"), 4, ttl_seconds=5)
    cache.invalidate_prefix(("b",))
    assert cache.get(b, ttl_seconds=5) is None
    cache.clear()


@pytest.mark.parametrize("value", ["  =1", " +1", " -1", " @item", "\n=1", "\tname", "\rname"])
def test_spreadsheet_text_is_escaped_even_after_whitespace(value):
    assert sanitize_csv_cell(value) == "'" + value


@pytest.mark.integration
def test_export_scopes_and_csv_quoting(backend_db):
    client, sessions = backend_db
    path = "/api/v1/datasets/{}/export/customers.csv"
    with sessions() as db:
        for owner, key in [("test-contract-user", "mine"), ("other", "private")]:
            ensure_workspace_and_dataset(db, owner_id=owner, dataset_id=key, name=key)
        db.commit()
        assert client.get(path.format("private")).status_code == 404
        empty = client.get(path.format("mine"))
        assert len(list(csv.reader(io.StringIO(empty.text)))) == 1
        ids = dict(owner_id="test-contract-user", dataset_id="mine", customer_id="c1")
        db.add(Customer(**ids, name='  =SUM(1,2)', country='A, "B"\nC'))
        db.flush()
        db.add(CustomerMetric(**ids, snapshot_date=date(2024, 1, 1), historical_revenue=-12.34))
        db.commit()
    result = client.get(path.format("mine"))
    assert result.headers["content-type"].startswith("text/csv")
    header, row = csv.reader(io.StringIO(result.text))
    assert len(header) == len(row)
    assert "'  =SUM(1,2)" in row and 'A, "B"\nC' in row
    assert "-12.34" in row


@pytest.mark.integration
def test_action_queues_preserve_signed_history_and_limit_per_group(backend_db):
    client, sessions = backend_db
    owner = "test-contract-user"
    with sessions() as db:
        ensure_workspace_and_dataset(db, owner_id=owner, dataset_id="shop", name="Shop")
        db.commit()
        url = "/api/v1/actions?datasetId=shop"
        assert client.get(url).json()["bestGoingQuiet"] == []
        for cid, segment, days, amount in [
            ("a", "At Risk", 100, 20), ("b", "At Risk", 101, 30),
            ("c", "Champions", 90, 45), ("d", "Dormant", 160, -5),
        ]:
            keys = dict(owner_id=owner, dataset_id="shop", customer_id=cid)
            db.add(Customer(**keys))
            db.flush()
            db.add(CustomerMetric(**keys, snapshot_date=date(2024, 1, 1), segment=segment,
                                  total_orders=2, recency_days=days, historical_revenue=amount))
        db.commit()
    assert client.get(url + "&limit=0").status_code == 422
    result = client.get(url + "&limit=1").json()
    assert [row["customerId"] for row in result["bestGoingQuiet"]] == ["b"]
    assert result["likelyToBuySoon"][0]["predictedClv"] is None
    assert result["sleepingCustomers"][0]["historicalRevenue"] == -5
