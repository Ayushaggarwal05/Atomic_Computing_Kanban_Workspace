# Launchboard

**Launchboard** is a single-user Kanban project management workspace with a React/Vite frontend and a FastAPI + Google Gemini backend for AI board summaries.

- **Public GitHub Repo:** *(add your repository URL after pushing)*
- **Live Frontend URL:** *(pending Vercel deployment — see Production Deployment below)*
- **Loom Demo:** *(pending recording — see 3–4 Minute Loom Outline below)*

---

## Features

- **Workspace & Boards:** Opens straight to a seeded **Website Launch** board; create, rename, delete (when more than one board exists), and switch between multiple boards (`To Do`, `In Progress`, and `Done` created by default on new boards).
- **Lists & Explicit Statuses:** Add custom lists with an explicit workflow status (`todo`, `in_progress`, `done`), rename lists while preserving their status, and delete empty lists.
- **Cards & Drag-and-Drop:** Create, edit, delete, reorder, and move cards across lists (including empty lists) via `dnd-kit` pointer/keyboard drag handles or the card editor's **Move to list** control.
- **AI Board Summary (Bonus Feature):** Computes exact status counts in Python and calls Google Gemini structured outputs (`google-genai`) via FastAPI `POST /api/summary` to generate **Completed**, **In progress**, and **Next steps** sections. Handles loading, empty boards, outdated summaries, timeouts, quota errors, and retries cleanly.

---

## How Card Order and Persistence Work

- **Source of Truth for Order:** The workspace models boards containing lists containing ordered `cards` arrays (`Board -> BoardList -> Card[]`). Each list's `cards` array is the single source of truth for display order and persistence.
- **Shared Move Operation:** Both drag-and-drop and the card editor's **Move to list** dropdown call one shared `moveCardInLists` helper (`frontend/src/state/workspaceReducer.ts`) that removes the card ID from every list before inserting it at the target index, guaranteeing a moved card always appears exactly once. Cancelling a drag or dropping outside a valid target restores the pre-drag snapshot.
- **Browser Persistence (`launchboard:v1`):** Workspace state is restored and validated from `localStorage` on load before enabling writes. Data persists **in the same browser**; no account or database is used. When the user clicks **Summarize board**, the frontend sends a JSON snapshot of the active board to the FastAPI backend (`POST /api/summary`), which returns the structured summary without storing board data.

---

## Local Setup

### 1. Backend (`backend/`)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Paste your Google AI Studio key into `backend/.env` (gitignored; see `backend/.env.example`):

```env
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=
CORS_ORIGINS=http://localhost:5173
```

Start the FastAPI server from the repository root:

```powershell
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```

Or directly from `backend/` (without activating `.venv`):

```powershell
.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

See [backend/README.md](backend/README.md) for the full `GET /health` and `POST /api/summary` contract.

### 2. Frontend (`frontend/`)

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and reads `VITE_API_BASE_URL` (defaults to `http://localhost:8000`; see `frontend/.env.example`).

### Checks

```powershell
# Backend tests
backend\.venv\Scripts\python.exe -m pytest -v backend/tests -c backend/pytest.ini

# Frontend build, lint, and tests
npm --prefix frontend run build
npm --prefix frontend run lint
npm --prefix frontend test
```

---

## Environment Variables

### Backend (`backend/.env` / Render)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for non-empty summaries) | *(none)* | Google Gemini API key. Kept server-side only; never exposed to `VITE_*` or frontend files. |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Override if your API project uses another model (e.g. `gemini-3.6-flash` or `gemini-3.8-flash`). |
| `CORS_ORIGINS` | Yes (in prod) | `http://localhost:5173` | Comma-separated exact frontend origins, e.g. `http://localhost:5173,https://launchboard.vercel.app`. |
| `GEMINI_TIMEOUT_SECONDS` | No | `15.0` | Provider request timeout in seconds. |

### Frontend (`frontend/.env` / Vercel)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Yes (in prod) | `http://localhost:8000` | Origin of the FastAPI backend (set to your Render URL before running the Vercel production build). |

---

## Production Deployment (Free, No Credit Card)

Both hosts below support free tiers without requiring a credit card:

### 1. Deploy Backend on Render (Free Web Service)

Create the service manually via **Render Dashboard → New → Web Service** (selecting the **Free** instance plan avoids blueprint billing prompts):

- **Root Directory:** `backend`
- **Runtime:** Python 3
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/health`
- **Environment Variables:**
  - `GEMINI_API_KEY` = your Gemini API key
  - `GEMINI_MODEL` = *(optional, defaults to `gemini-3.5-flash-lite`)*
  - `CORS_ORIGINS` = your exact Vercel production URL (e.g. `https://your-launchboard.vercel.app`)

*(Note: Render Free Web Services sleep after 15 minutes of inactivity and take ~30–60 seconds on the first cold-start request.)*

### 2. Deploy Frontend on Vercel (Hobby Plan)

Import the same GitHub repository in **Vercel → Add New Project**:

- **Root Directory:** `frontend`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables** *(set before building)*:
  - `VITE_API_BASE_URL` = your Render backend URL (e.g. `https://launchboard-api.onrender.com`)

After Vercel gives you the live `https://...vercel.app` URL, update `CORS_ORIGINS` on Render to include that exact origin (no trailing slash) and redeploy/restart the Render service if needed.

---

## 3–4 Minute Loom Demo Outline

1. **Intro & Live Board (0:00–0:45):** Open the live Vercel URL straight to the seeded **Website Launch** board (`To Do`, `In Progress`, `Done`). Briefly point out the workspace layout, status indicators, and local browser persistence.
2. **Create, Move & Persistence Check (0:45–1:45):** Create a new card titled **Verify analytics events** in **To Do**, open its editor to add a description/priority, drag it (or move it via **Move to list**) into **In Progress**, and refresh the browser to prove the card details, list membership, and exact order persist in `localStorage`.
3. **AI Board Summary (1:45–2:30):** Click **Summarize board** to trigger the live FastAPI + Gemini summary, showing deterministic status counts alongside **Completed**, **In progress**, and **Next steps**. Point out that moving a card marks the summary outdated until refreshed.
4. **Architecture Walkthrough & Next Step (2:30–3:30):** Briefly show `moveCardInLists` in `frontend/src/state/workspaceReducer.ts` (one shared move helper for both drag-and-drop and the keyboard-accessible editor) and `POST /api/summary` in `backend/app/main.py` (Python counts + Gemini structured output + server-side API key). Close by noting that replacing `localStorage` with a database would enable cross-device sync and multi-user boards.
