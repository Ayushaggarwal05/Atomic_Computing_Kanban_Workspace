# Launchboard

A full-stack Kanban project management workspace with drag-and-drop task organization, automatic browser persistence, and on-demand AI board summaries powered by Google Gemini.

Launchboard opens directly into an interactive **Website Launch** board with zero sign-up required—designed to feel fast, uncluttered, and accessible across desktop and mobile.

---

## Key Features

- **Multi-Board Workspace:** Switch between boards, create new boards (initialized with **To Do**, **In Progress**, and **Done** columns), rename boards, or delete boards when more than one exists.
- **Custom Columns & Explicit Statuses:** Add lists mapped to `To Do`, `In Progress`, or `Done`, rename columns without losing their workflow status, and remove empty columns.
- **Drag-and-Drop & Accessible Controls:** Reorder cards within a column or move them across columns (including empty ones) with `dnd-kit` pointer/keyboard drag handles, or use the **Move to list** selector inside the card editor dialog.
- **Card Details:** Inline quick-add for fast capture plus an accessible modal editor for titles, descriptions, priorities (`Low`, `Medium`, `High`), and deletion.
- **Automatic Local Persistence:** Saves boards, columns, and exact card order in browser `localStorage` (`launchboard:v1`), recovering gracefully if storage is unavailable or corrupted.
- **AI Board Summary:** Generates a structured summary (**Completed**, **In progress**, and **Next steps**) alongside live workflow counts via a FastAPI + Google Gemini backend. Tracks board changes to flag outdated summaries and handles timeouts, rate limits, and retries cleanly.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, `dnd-kit`, Lucide Icons, Vitest + React Testing Library
- **Backend:** Python, FastAPI, Pydantic v2, Uvicorn, Google GenAI SDK (`google-genai`), Pytest

---

## Architecture & Engineering Notes

- **Stateless AI Backend:** The React app owns board state and browser persistence. The FastAPI backend (`POST /api/summary`) is completely stateless—it only receives the active board snapshot when the user requests a summary, keeping the `GEMINI_API_KEY` strictly on the server.
- **Deterministic Counts + Structured AI Output:** Card counts (`total`, `todo`, `in_progress`, `done`) are computed directly in Python from each column's explicit workflow status, while Gemini's JSON schema mode generates concise, traceable bullet points.
- **Prompt & Request Guardrails:** Board text is framed strictly as untrusted data inside `<board_data>` tags, inputs are bounded by field length, list/card count, and raw request size limits (`128 KB`), and empty boards return zero counts immediately without calling Gemini.
- **Duplicate-Free Card Moves:** Drag-and-drop and the editor's **Move to list** selector share one `moveCardInLists` reducer helper so a moved card always appears exactly once, and cancelled drags restore the pre-drag snapshot.

---

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI routes (GET /health, POST /api/summary), CORS, size limits
│   │   ├── schemas.py         # Pydantic validation, limits, and status count calculation
│   │   ├── gemini_service.py  # Google Gemini structured output client and error mapping
│   │   └── config.py          # Environment & CORS configuration
│   ├── tests/                 # API, validation, and Gemini service unit tests
│   ├── requirements.txt       # Production Python dependencies
│   ├── requirements-dev.txt   # Development & test dependencies
│   └── .env.example           # Backend environment template
├── frontend/
│   ├── src/
│   │   ├── api/summary.ts     # Typed API client for POST /api/summary
│   │   ├── components/        # Sidebar, Columns, Cards, Modals, AI Summary Panel
│   │   ├── data/seed.ts       # Default "Website Launch" starter board
│   │   ├── state/             # Workspace reducer and shared card move logic
│   │   └── utils/storage.ts   # Versioned localStorage persistence
│   ├── package.json
│   └── .env.example           # Frontend environment template
└── README.md
```

---

## Getting Started Locally

### Prerequisites

- **Node.js** 20+ and **npm**
- **Python** 3.11+
- A **Google Gemini API key** from Google AI Studio (only required for AI summaries on non-empty boards)

### 1. Run the Backend (`backend/`)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example` and add your key:

```env
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
CORS_ORIGINS=http://localhost:5173
```

Start the API server:

```powershell
# From backend/
.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000

# Or from the repository root
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

The API runs at `http://127.0.0.1:8000` (health check: `GET /health`, docs: `/docs`). See [backend/README.md](backend/README.md) for the full endpoint contract.

### 2. Run the Frontend (`frontend/`)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. By default, the frontend calls `http://localhost:8000`; set `VITE_API_BASE_URL` in `frontend/.env` to point elsewhere.

---

## Running Tests & Checks

```powershell
# Backend tests (pytest)
backend\.venv\Scripts\python.exe -m pytest -v backend/tests -c backend/pytest.ini

# Frontend typecheck/build, lint, and tests
npm --prefix frontend run build
npm --prefix frontend run lint
npm --prefix frontend test
```

---

## Environment Variables

| Service | Variable | Required | Default | Description |
| --- | --- | --- | --- | --- |
| Backend | `GEMINI_API_KEY` | Yes (for AI summary) | — | Google Gemini API key (server-side only) |
| Backend | `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model ID used for summaries |
| Backend | `CORS_ORIGINS` | Yes (in prod) | `http://localhost:5173` | Comma-separated allowed frontend origins |
| Backend | `GEMINI_TIMEOUT_SECONDS` | No | `15.0` | Timeout for Gemini API requests |
| Frontend | `VITE_API_BASE_URL` | Yes (in prod) | `http://localhost:8000` | Base URL of the FastAPI backend |

---

## Deployment

This monorepo deploys cleanly across **Render** (backend) and **Vercel** (frontend):

- **Backend (Render Web Service):**
  - Root Directory: `backend`
  - Build Command: `pip install -r requirements.txt`
  - Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  - Health Check Path: `/health`
  - Env Vars: `GEMINI_API_KEY`, `GEMINI_MODEL`, `CORS_ORIGINS`
- **Frontend (Vercel Vite Project):**
  - Root Directory: `frontend`
  - Build Command: `npm run build`
  - Output Directory: `dist`
  - Env Vars: `VITE_API_BASE_URL` (set to your deployed backend URL)
