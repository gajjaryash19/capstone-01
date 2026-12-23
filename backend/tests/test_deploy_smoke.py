"""Regression checks for production deployment probes."""
from email.message import Message
from io import BytesIO
from urllib.error import HTTPError

import pytest

from scripts import deploy_smoke


ROOT = "https://api.example"
ORIGIN = "https://shop.example"


class Response(BytesIO):
    def __init__(self, **headers):
        super().__init__(b'{"status":"healthy"}')
        self.status = 200
        self.headers = Message()
        for key, value in headers.items():
            self.headers[key] = value


@pytest.mark.parametrize("exposed", ["/docs", "/redoc", "/openapi.json"])
def test_smoke_rejects_each_exposed_document(monkeypatch, exposed):
    def open_url(url, timeout):
        if url == ROOT + "/api/v1/datasets":
            raise HTTPError(url, 401, "Unauthorized", Message(), None)
        if url in (ROOT + "/health", ROOT + "/api/v1/system", ROOT + exposed):
            return Response(**{"X-Request-ID": "probe", "X-Content-Type-Options": "nosniff"})
        raise HTTPError(url, 404, "Not found", Message(), None)

    monkeypatch.setattr(deploy_smoke.urllib.request, "urlopen", open_url)
    with pytest.raises(RuntimeError, match="unexpectedly enabled") as error:
        deploy_smoke.run_smoke(ROOT, expect_docs_disabled=True)
    assert exposed in str(error.value)


@pytest.mark.parametrize("fault", [None, "wildcard", "headers", "method", "reflected", "error_origin"])
def test_browser_preflight(monkeypatch, fault):
    origins = []

    def open_url(request, timeout):
        assert request.get_method() == "OPTIONS"
        assert request.full_url == ROOT + "/api/v1/datasets"
        origin = request.get_header("Origin")
        origins.append(origin)
        if origin != ORIGIN and fault != "reflected":
            headers = Message()
            if fault == "error_origin":
                headers["Access-Control-Allow-Origin"] = origin
            raise HTTPError(request.full_url, 400, "Denied", headers, None)
        return Response(**{
            "Access-Control-Allow-Origin": "*" if fault == "wildcard" else origin,
            "Access-Control-Allow-Methods": "POST" if fault == "method" else "GET, POST",
            "Access-Control-Allow-Headers": "X-Request-ID" if fault == "headers" else "Authorization, X-Request-ID",
        })

    monkeypatch.setattr(deploy_smoke.urllib.request, "urlopen", open_url)
    if fault:
        with pytest.raises(RuntimeError):
            deploy_smoke.check_browser_access(ROOT, ORIGIN)
    else:
        deploy_smoke.check_browser_access(ROOT, ORIGIN)
        assert origins == [ORIGIN, "https://untrusted.invalid"]
