# OPTRA (unified app)

Two modules in one app: **Optimize** (refinery LP solver, cost analysis, scenarios) and **Analytics** (data cleaning, ML, forecasting).

```
optra-app/
  backend/      one FastAPI app   (/api/optimize, /api/analytics)
  frontend/     one React/Vite app (sidebar shell + both modules as routes)
  render.yaml   optional Render Blueprint for the backend
  DEPLOY.md     step-by-step deployment guide (Render + Vercel)
```

## Run locally

Backend (Python 3.12):
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Frontend (Node 18+), in a second terminal:
```bash
cd frontend
npm install
npm run dev          # http://localhost:5173  (Vite proxies /api -> :8000, no env vars needed)
```
Then open http://localhost:5173. Run `npm install` once and commit the generated `package-lock.json` for reproducible builds.

## Backend checks (run these first on your machine)
```bash
cd backend
pip install -r requirements-dev.txt
python scripts/check_all.py
```
Runs: the optimize sample validation, the analytics sample verification, an HTTP smoke test of both demos through the merged app (plus CORS), and a static frontend-to-backend route check.

## What changed in the module code

Everything else is byte-for-byte the original.

| Where | Change | Why |
|---|---|---|
| `backend/app/optimize/routers/*_router.py` | router prefix `/api/models` -> `/models` | mount adds `/api/optimize` |
| `backend/app/analytics/router.py` | was `main.py`: `FastAPI()` -> `APIRouter()`, no CORS, `app.x` imports -> relative, paths drop `/api`, two error-hint strings name the new paths | mount adds `/api/analytics`; package-name clash (both were `app`) |
| `backend/scripts/*` | original validation scripts, import paths only | new package layout |
| `frontend/.../optimize/lib/api.js`, `.../analytics/lib/api.js` | `BASE` -> `${API_ORIGIN}/api/<module>` | merged backend + env-configurable URL |
| `.../analytics/components/ui/Badge.jsx` | `bg-amber-soft` -> `bg-amber-tint` | the two modules defined `amber.soft` differently |
| `.../analytics/components/charts/theme.js`, `features/AnalyzePanel.jsx` | `IBM Plex Mono` -> `JetBrains Mono` | one font system |
| `.../analytics/AnalyticsPage.jsx` | was `App.jsx`; `h-screen` -> `h-full`, renamed component | sits inside the shell |
| `.../optimize/OptimizePage.jsx` | was `App.jsx`; `min-h-screen` -> `min-h-full`, renamed component | sits inside the shell |

Dependency notes: `fastapi/uvicorn/pydantic/python-multipart` use optimize's exact pins (they satisfy analytics' ranges, so no real conflict). Prophet and statsmodels are **not** needed (analytics uses its own Holt-Winters). `numpy` is capped `<2.0` as an untested precaution for OR-Tools 9.11.

## Known limitations
- Both modules keep state in server memory (no database). It resets when the server restarts or sleeps, and the Analytics dataset is shared by all visitors.
- Analytics keeps its own 5-step side rail next to the shell sidebar; on phones that is cramped.
- `text-base-200` (used twice in Optimize) was never defined in the original theme either; it is a harmless no-op, left as is.
