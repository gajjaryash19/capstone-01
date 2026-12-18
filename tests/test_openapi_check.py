from scripts.check_openapi import normalize_openapi


def test_normalize_openapi_handles_python_422_reason_phrase_variants() -> None:
    snapshot = {
        "paths": {
            "/items": {
                "get": {
                    "responses": {
                        "422": {"description": "Unprocessable Entity"},
                        "500": {"description": "Internal Server Error"},
                    }
                }
            }
        }
    }
    generated = {
        "paths": {
            "/items": {
                "get": {
                    "responses": {
                        "422": {"description": "Unprocessable Content"},
                        "500": {"description": "Internal Server Error"},
                    }
                }
            }
        }
    }

    assert normalize_openapi(snapshot) == normalize_openapi(generated)
