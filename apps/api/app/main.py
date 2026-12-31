"""FastAPI application entry point. Run with: uv run uvicorn app.main:app --reload"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import business, health, me, website


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(title="Business Platform API", version="0.1.0")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router)
    app.include_router(me.router)
    app.include_router(business.router)
    app.include_router(website.router)

    return app


app = create_app()
