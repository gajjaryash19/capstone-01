"""Exercise adjusted authentication timestamps without an external clock service."""
from contextlib import nullcontext
from email.utils import formatdate
from types import SimpleNamespace
from urllib.error import HTTPError

import pytest
from fastapi import HTTPException

from backend.app.core import auth

pytestmark = pytest.mark.unit


@pytest.mark.parametrize("changes", [
    {"exp": 1000}, {"exp": None}, {"exp": float("inf")}, {"exp": float("nan")},
    {"nbf": 1061}, {"iat": 1061}, {"iat": float("nan")}, {"nbf": True},
])
def test_adjusted_token_times_fail_closed(changes):
    with pytest.raises(HTTPException) as error:
        auth._validate_adjusted_timestamps({"exp": 1001, **changes}, 1000)
    assert error.value.status_code == 401


def test_adjusted_time_accepts_leeway_boundary():
    auth._validate_adjusted_timestamps({"exp": 1001, "nbf": 1060, "iat": 1060}, 1000)


@pytest.mark.parametrize("header,expected", [
    (None, 0), ("invalid", 0), (formatdate(1060, usegmt=True), 0), (formatdate(900, usegmt=True), -100),
])
def test_clock_offset_fallback_cache_and_expiry(monkeypatch, header, expected):
    now = [1.0]
    methods = []

    def request(req, timeout):
        methods.append(req.method)
        if req.method == "HEAD":
            raise HTTPError(req.full_url, 405, "unsupported", {}, None)
        return nullcontext(SimpleNamespace(headers={"Date": header}))

    monkeypatch.setattr(auth.urllib.request, "urlopen", request)
    monkeypatch.setattr(auth, "_clock_offsets", {})
    monkeypatch.setattr(auth, "time", SimpleNamespace(time=lambda: 1000, monotonic=lambda: now[0]))
    endpoint = "https://auth.example.invalid"
    assert auth._get_trusted_clock_offset("http://localhost") == 0
    assert auth._get_trusted_clock_offset(endpoint) == expected
    assert auth._get_trusted_clock_offset(endpoint + "/") == expected
    assert methods == ["HEAD", "GET"]
    now[0] += auth._CLOCK_OFFSET_TTL_SEC
    assert auth._get_trusted_clock_offset(endpoint) == expected
    assert methods == ["HEAD", "GET"] * 2
