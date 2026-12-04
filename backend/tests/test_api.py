"""Endpoint, validation, CORS, and configuration tests for Launchboard API."""

from __future__ import annotations

from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.config import DEFAULT_GEMINI_MODEL, Settings, load_settings, parse_cors_origins
from app.gemini_service import (
    GeminiBoardSummarizer,
    InvalidProviderResponseError,
    ProviderQuotaError,
    ProviderTimeoutError,
)
from app.main import create_app, get_summarizer
from app.schemas import GeminiSummaryPayload, MAX_CARDS_PER_BOARD, MAX_LISTS_PER_BOARD


def _make_settings(**overrides) -> Settings:
    defaults = {
        "gemini_api_key": None,
        "gemini_model": DEFAULT_GEMINI_MODEL,
        "cors_origins": ("http://localhost:5173", "https://launchboard-app.vercel.app"),
        "gemini_timeout_seconds": 5.0,
        "max_request_bytes": 128 * 1024,
    }
    defaults.update(overrides)
    return Settings(**defaults)


def _sample_board_payload(*, list_name: str = "In Progress", status: str = "in_progress"):
    return {
        "board": {
            "id": "board-1",
            "name": "Website Launch",
            "lists": [
                {
                    "id": "list-1",
                    "name": list_name,
                    "status": status,
                    "cards": [
                        {
                            "id": "card-1",
                            "title": "Connect the contact form",
                            "description": "Verify submissions reach the inbox.",
                            "priority": "high",
                        }
                    ],
                }
            ],
        }
    }


def test_health_works_without_gemini_key():
    app = create_app(_make_settings(gemini_api_key=None))
    client = TestClient(app)

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_empty_board_returns_zero_counts_without_calling_gemini():
    called = False

    class FailIfCalledSummarizer:
        async def summarize(self, _board, _counts):
            nonlocal called
            called = True
            raise AssertionError("Gemini should not be called for an empty board")

    app = create_app(_make_settings(gemini_api_key=None))
    app.dependency_overrides[get_summarizer] = lambda: FailIfCalledSummarizer()
    client = TestClient(app)

    response = client.post(
        "/api/summary",
        json={
            "board": {
                "id": "board-1",
                "name": "Empty Launch",
                "lists": [
                    {"id": "list-1", "name": "To Do", "status": "todo", "cards": []},
                    {"id": "list-2", "name": "Shipped", "status": "done", "cards": []},
                ],
            }
        },
    )

    assert response.status_code == 200
    assert called is False
    assert response.json() == {
        "counts": {"total": 0, "todo": 0, "in_progress": 0, "done": 0},
        "completed": [],
        "in_progress": [],
        "next_steps": [],
    }


def test_summary_success_and_renamed_done_list_counts():
    class FakeSummarizer:
        async def summarize(self, _board, _counts):
            return GeminiSummaryPayload(
                completed=["Launch landing page after final copy review."],
                in_progress=["Connect the contact form and verify submissions reach the inbox."],
                next_steps=["Configure custom domain DNS records."],
            )

    app = create_app(_make_settings(gemini_api_key="test-key"))
    app.dependency_overrides[get_summarizer] = lambda: FakeSummarizer()
    client = TestClient(app)

    payload = {
        "board": {
            "id": "board-1",
            "name": "Website Launch",
            "lists": [
                {
                    "id": "list-done",
                    "name": "Shipped",
                    "status": "done",
                    "cards": [
                        {
                            "id": "card-done",
                            "title": "Launch landing page",
                        }
                    ],
                },
                {
                    "id": "list-ip",
                    "name": "In Progress",
                    "status": "in_progress",
                    "cards": [
                        {
                            "id": "card-ip",
                            "title": "Connect the contact form",
                            "description": "Verify submissions reach the inbox.",
                            "priority": "high",
                        }
                    ],
                },
                {
                    "id": "list-todo",
                    "name": "Backlog",
                    "status": "todo",
                    "cards": [
                        {
                            "id": "card-todo",
                            "title": "Configure custom domain",
                            "description": None,
                            "priority": None,
                        }
                    ],
                },
            ],
        }
    }

    response = client.post("/api/summary", json=payload)

    assert response.status_code == 200
    assert response.json() == {
        "counts": {"total": 3, "todo": 1, "in_progress": 1, "done": 1},
        "completed": ["Launch landing page after final copy review."],
        "in_progress": ["Connect the contact form and verify submissions reach the inbox."],
        "next_steps": ["Configure custom domain DNS records."],
    }


def test_rejects_blank_names_and_titles_without_echoing_board_input():
    app = create_app(_make_settings())
    client = TestClient(app)

    bad_payload = _sample_board_payload()
    bad_payload["board"]["lists"][0]["cards"][0]["title"] = "   "

    response = client.post("/api/summary", json=bad_payload)

    assert response.status_code == 422
    body = response.json()
    assert body["error"] == "validation_error"
    assert "Card title must not be blank" in body["detail"]
    assert "Connect the contact form" not in response.text
    assert "Website Launch" not in response.text


def test_rejects_invalid_status_and_priority():
    app = create_app(_make_settings())
    client = TestClient(app)

    bad_status = _sample_board_payload(status="blocked")
    assert client.post("/api/summary", json=bad_status).status_code == 422

    bad_priority = _sample_board_payload()
    bad_priority["board"]["lists"][0]["cards"][0]["priority"] = "urgent"
    assert client.post("/api/summary", json=bad_priority).status_code == 422


def test_rejects_board_with_too_many_lists_or_cards():
    app = create_app(_make_settings())
    client = TestClient(app)

    too_many_lists = {
        "board": {
            "id": "board-1",
            "name": "Huge Board",
            "lists": [
                {"id": f"list-{i}", "name": f"List {i}", "status": "todo", "cards": []}
                for i in range(MAX_LISTS_PER_BOARD + 1)
            ],
        }
    }
    resp_lists = client.post("/api/summary", json=too_many_lists)
    assert resp_lists.status_code == 422
    assert resp_lists.json()["error"] == "board_too_large"
    assert str(MAX_LISTS_PER_BOARD) in resp_lists.json()["detail"]

    too_many_cards = {
        "board": {
            "id": "board-1",
            "name": "Card Flood",
            "lists": [
                {
                    "id": "list-1",
                    "name": "To Do",
                    "status": "todo",
                    "cards": [
                        {"id": f"c-{i}", "title": f"Task {i}"}
                        for i in range(MAX_CARDS_PER_BOARD + 1)
                    ],
                }
            ],
        }
    }
    resp_cards = client.post("/api/summary", json=too_many_cards)
    assert resp_cards.status_code == 422
    assert resp_cards.json()["error"] == "board_too_large"
    assert str(MAX_CARDS_PER_BOARD) in resp_cards.json()["detail"]


def test_rejects_oversized_raw_request_body():
    app = create_app(_make_settings(max_request_bytes=512))
    client = TestClient(app)

    payload = _sample_board_payload()
    payload["board"]["lists"][0]["cards"][0]["description"] = "x" * 1000

    response = client.post("/api/summary", json=payload)

    assert response.status_code == 413
    assert response.json()["error"] == "payload_too_large"


def test_missing_api_key_returns_predictable_503_for_non_empty_board():
    app = create_app(_make_settings(gemini_api_key=None))
    client = TestClient(app)

    response = client.post("/api/summary", json=_sample_board_payload())

    assert response.status_code == 503
    assert response.json()["error"] == "missing_configuration"


def test_maps_provider_quota_timeout_and_invalid_response_errors():
    def make_override(error):
        class FailingSummarizer:
            async def summarize(self, _board, _counts):
                raise error

        return lambda: FailingSummarizer()

    for exc, expected_status, expected_code in [
        (ProviderQuotaError(), 429, "provider_quota_exceeded"),
        (ProviderTimeoutError(), 504, "provider_timeout"),
        (InvalidProviderResponseError(), 502, "invalid_provider_response"),
    ]:
        app = create_app(_make_settings(gemini_api_key="test-key"))
        app.dependency_overrides[get_summarizer] = make_override(exc)
        client = TestClient(app)

        response = client.post("/api/summary", json=_sample_board_payload())
        assert response.status_code == expected_status
        assert response.json()["error"] == expected_code


def test_cors_allows_configured_origins_and_blocks_unknown_origins():
    app = create_app(
        _make_settings(
            cors_origins=("http://localhost:5173", "https://launchboard.vercel.app")
        )
    )
    client = TestClient(app)

    ok_local = client.get("/health", headers={"Origin": "http://localhost:5173"})
    assert ok_local.headers.get("access-control-allow-origin") == "http://localhost:5173"

    ok_prod = client.get("/health", headers={"Origin": "https://launchboard.vercel.app"})
    assert ok_prod.headers.get("access-control-allow-origin") == "https://launchboard.vercel.app"

    blocked = client.get("/health", headers={"Origin": "https://evil.example.com"})
    assert "access-control-allow-origin" not in blocked.headers


def test_parse_cors_origins_and_env_precedence(monkeypatch, tmp_path):
    assert parse_cors_origins(" http://localhost:5173 , https://app.vercel.app/ ") == (
        "http://localhost:5173",
        "https://app.vercel.app",
    )

    env_file = tmp_path / ".env"
    env_file.write_text(
        "GEMINI_API_KEY=from-file-key\nGEMINI_MODEL=gemini-3.6-flash\n",
        encoding="utf-8",
    )
    monkeypatch.setattr("app.config.ENV_FILE", env_file)
    monkeypatch.setenv("GEMINI_API_KEY", "from-deploy-env")
    monkeypatch.delenv("GEMINI_MODEL", raising=False)

    settings = load_settings(load_env_file=True)
    assert settings.gemini_api_key == "from-deploy-env"
    assert settings.gemini_model == "gemini-3.6-flash"


def test_mocked_gemini_client_end_to_end():
    captured = {}

    class FakeModels:
        def generate_content(self, *, model, contents, config):
            captured["model"] = model
            captured["contents"] = contents
            captured["config"] = config
            return SimpleNamespace(
                parsed=GeminiSummaryPayload(
                    completed=["Should be cleared because done count is 0"],
                    in_progress=["Connect the contact form and verify submissions reach the inbox."],
                    next_steps=[],
                )
            )

    fake_client = SimpleNamespace(models=FakeModels())
    settings = _make_settings(gemini_api_key="test-key", gemini_model="gemini-3.5-flash-lite")
    summarizer = GeminiBoardSummarizer(
        settings=settings,
        client_factory=lambda _key, _timeout: fake_client,
    )

    app = create_app(settings)
    app.dependency_overrides[get_summarizer] = lambda: summarizer
    client = TestClient(app)

    response = client.post("/api/summary", json=_sample_board_payload())

    assert response.status_code == 200
    assert captured["model"] == "gemini-3.5-flash-lite"
    assert "<board_data>" in captured["contents"]
    assert response.json() == {
        "counts": {"total": 1, "todo": 0, "in_progress": 1, "done": 0},
        "completed": [],
        "in_progress": ["Connect the contact form and verify submissions reach the inbox."],
        "next_steps": [],
    }


def test_malformed_json_and_http_errors_return_predictable_json():
    app = create_app(_make_settings())
    client = TestClient(app)

    bad_json = client.post(
        "/api/summary",
        content="{not valid json",
        headers={"Content-Type": "application/json"},
    )
    assert bad_json.status_code == 422
    assert bad_json.json()["error"] == "invalid_json"

    not_found = client.get("/does-not-exist")
    assert not_found.status_code == 404
    assert not_found.json()["error"] == "not_found"

    wrong_method = client.get("/api/summary")
    assert wrong_method.status_code == 405
    assert wrong_method.json()["error"] == "method_not_allowed"


def test_unhandled_exception_returns_safe_500_with_cors():
    class CrashingSummarizer:
        async def summarize(self, _board, _counts):
            raise RuntimeError("secret-db-or-key-detail")

    app = create_app(_make_settings(gemini_api_key="test-key"))
    app.dependency_overrides[get_summarizer] = lambda: CrashingSummarizer()
    client = TestClient(app)

    response = client.post(
        "/api/summary",
        json=_sample_board_payload(),
        headers={"Origin": "http://localhost:5173"},
    )

    assert response.status_code == 500
    assert response.json()["error"] == "internal_server_error"
    assert "secret-db-or-key-detail" not in response.text
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
