from contextlib import asynccontextmanager
import logging
import os

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from sqlalchemy import text
from .workspace import router
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import create_async_engine

logger = logging.getLogger("evo")

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.engine = None
    raw = os.getenv("DATABASE_URL")
    if raw:
        url = make_url(raw).set(drivername="postgresql+asyncpg")
        app.state.engine = create_async_engine(
            url, pool_pre_ping=True, pool_size=2, max_overflow=2,
            connect_args={"ssl": "require", "timeout": 5, "command_timeout": 5},
        )
    try:
        yield
    finally:
        if app.state.engine is not None:
            await app.state.engine.dispose()

app = FastAPI(title="EVO API", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware,
    allow_origins=["https://sanjayedev.github.io", "http://localhost:5173", "https://localhost"],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Content-Type", "Authorization"])
app.include_router(router)

@app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
async def web_home():
    return RedirectResponse("https://sanjayedev.github.io/EVO/", status_code=302)

@app.get("/health")
async def health():
    return {"status": "ok", "service": "evo"}

@app.get("/ready")
async def ready(request: Request):
    engine = request.app.state.engine
    if engine is None:
        raise HTTPException(503, "Database not configured")
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception:
        logger.warning("Database readiness check failed")
        raise HTTPException(503, "Database unavailable") from None
    return {"status": "ready"}

@app.get("/api/v1/status")
async def status():
    return {"service": "evo", "version": "0.1.0", "intelligence": "not_connected"}
