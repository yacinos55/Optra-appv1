"""
OPTRA — unified backend.

One FastAPI app that hosts both modules:

    /api/optimize/...   refining LP optimisation   (app/optimize)
    /api/analytics/...  data analytics + ML        (app/analytics)
    /api/health         liveness check for the whole app

Run locally:   uvicorn app.main:app --reload --port 8000
Run on Render: uvicorn app.main:app --host 0.0.0.0 --port $PORT

Configuration (environment variables):
    CORS_ORIGINS        Comma-separated list of browser origins allowed to call
                        this API, e.g. "https://optra-app.vercel.app".
                        Use "*" to allow any origin (fine for a public demo).
                        If unset, only the local Vite dev origins are allowed.
    CORS_ORIGIN_REGEX   Optional regex of extra allowed origins, e.g.
                        "https://optra-app-.*\\.vercel\\.app" to also allow
                        Vercel preview deployments.
"""
from __future__ import annotations

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .analytics.router import router as analytics_router
from .optimize.routers import models_router, optimize_router, scenarios_router

# Used only when CORS_ORIGINS is not set (i.e. local development).
DEV_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]


def _cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "")
    # Tolerate trailing slashes / stray spaces when people paste a URL.
    origins = [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]
    return origins or DEV_ORIGINS


app = FastAPI(
    title="OPTRA",
    description="Unified refining optimisation + analytics API.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_origin_regex=os.getenv("CORS_ORIGIN_REGEX") or None,
    # No cookies/auth are used, so credentials stay off (this also makes
    # allow_origins=["*"] valid).
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Optimize module: three routers, all mounted under /api/optimize ----------
for _router in (models_router.router, optimize_router.router, scenarios_router.router):
    app.include_router(_router, prefix="/api/optimize")

# --- Analytics module: one router, mounted under /api/analytics ---------------
app.include_router(analytics_router, prefix="/api/analytics")


@app.get("/")
def root() -> dict:
    return {
        "service": "optra",
        "docs": "/docs",
        "health": "/api/health",
        "modules": ["/api/optimize", "/api/analytics"],
    }


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "optra", "modules": ["optimize", "analytics"]}


@app.get("/api/optimize/health")
def optimize_health() -> dict:
    # Carried over from the standalone optimize module's /api/health.
    return {"status": "ok", "module": "optra-optimize"}
