# Launchboard Backend

Lightweight FastAPI service that summarizes Kanban boards using Google Gemini structured outputs.

## Dependencies & Local Setup

Install runtime dependencies (and test dependencies if running pytest):

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
# Optional for running tests:
pip install -r requirements-dev.txt
```

## Environment Variables

Local development reads `backend/.env` automatically even when Uvicorn is started from the repository root. Process/deployment environment variables always take precedence over `backend/.env`.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | For non-empty `POST /api/summary` | *(none)* | Google AI Studio / Gemini API key. Not required for `GET /health` or zero-card boards. |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model ID used for structured board summaries. Override this if your API project uses another model (for example `gemini-3.6-flash` or `gemini-3.8-flash`). |
| `CORS_ORIGINS` | No | `http://localhost:5173` | Comma-separated list of explicit frontend origins (e.g. `http://localhost:5173,https://launchboard.vercel.app`). |
| `GEMINI_TIMEOUT_SECONDS` | No | `15.0` | Timeout in seconds for Gemini API requests. |

Committed template: `backend/.env.example`.
Local secret file (gitignored): `backend/.env`.

## Run Locally

From the repository root:

```powershell
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

Or directly from `backend/` (without activating `.venv`):

```powershell
.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

## API Contract

### `GET /health`

Health check that never calls Gemini and works without `GEMINI_API_KEY`.

**Response (`200 OK`):**

```json
{
  "status": "ok"
}
```

### `POST /api/summary`

Computes deterministic card counts from each list's explicit `status` (`todo`, `in_progress`, `done`) and summarizes non-empty boards via Gemini structured output. Zero-card boards return zero counts and empty arrays without calling Gemini.

**Request Body:**

```json
{
  "board": {
    "id": "board-1",
    "name": "Website Launch",
    "lists": [
      {
        "id": "list-1",
        "name": "In Progress",
        "status": "in_progress",
        "cards": [
          {
            "id": "card-1",
            "title": "Connect the contact form",
            "description": "Verify submissions reach the inbox.",
            "priority": "high"
          }
        ]
      }
    ]
  }
}
```

**Field Rules & Limits:**

- `board.id`, `list.id`, `card.id`: non-blank strings, max 100 chars.
- `board.name`, `list.name`: non-blank strings, max 120 chars.
- `list.status`: `"todo"` | `"in_progress"` | `"done"`.
- `card.title`: non-blank string, max 200 chars.
- `card.description`: optional or `null`, max 2000 chars.
- `card.priority`: optional or `null`, one of `"low"` | `"medium"` | `"high"`.
- Board limits: max 20 lists, max 100 total cards, max 128 KB raw request body.

**Success Response (`200 OK`):**

```json
{
  "counts": {
    "total": 1,
    "todo": 0,
    "in_progress": 1,
    "done": 0
  },
  "completed": [],
  "in_progress": [
    "Connect the contact form and verify submissions reach the inbox."
  ],
  "next_steps": []
}
```

**Error Responses:**

All error responses return predictable JSON with `error` and `detail` fields (never leaking API keys, raw provider exceptions, or full board payloads):

```json
{
  "error": "board_too_large",
  "detail": "Board has 101 cards, which exceeds the limit of 100 cards for AI summary."
}
```

| Status | `error` Code | Cause |
| --- | --- | --- |
| `413` | `payload_too_large` | Raw HTTP request exceeds 128 KB. |
| `422` | `validation_error` | Missing/invalid fields, invalid enum, or blank name/title. |
| `422` | `board_too_large` | Board exceeds 20 lists or 100 total cards. |
| `429` | `provider_quota_exceeded` | Gemini rate limit or quota exceeded. |
| `502` | `invalid_provider_response` | Gemini returned invalid or unparseable structured output. |
| `502` | `provider_unavailable` | Upstream Gemini request failed. |
| `503` | `missing_configuration` | `GEMINI_API_KEY` is missing for a non-empty board. |
| `504` | `provider_timeout` | Gemini request exceeded `GEMINI_TIMEOUT_SECONDS`. |

## Running Tests

```powershell
backend\.venv\Scripts\python.exe -m pytest -v backend/tests -c backend/pytest.ini
```
