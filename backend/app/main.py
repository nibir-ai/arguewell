"""
ArgueWell FastAPI Application

Startup sequence:
  1. Load ML models (ONNX or mock)
  2. Connect to Redis
  3. Auto-create DB tables (dev) / run Alembic (prod)
  4. Register routers
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.cache import close_redis, ping_redis
from app.core.config import get_settings
from app.ml.argmining import load_argmining_model
from app.ml.counter_gen import load_counter_gen
from app.ml.scorer import load_scorer_model
from app.models.database import create_tables, ping_db
from app.models.schemas import HealthResponse
from app.routers import analyze, feedback, history

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
settings = get_settings()

# Track model load state
_model_state: dict[str, bool] = {
    "argmining": False,
    "scorer": False,
    "counter_gen": False,
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: startup → yield → shutdown."""
    logger.info("🚀 ArgueWell API starting up...")

    # Load models
    try:
        load_argmining_model()
        _model_state["argmining"] = True
    except Exception as e:
        logger.error(f"ArgMining load failed: {e}")

    try:
        load_scorer_model()
        _model_state["scorer"] = True
    except Exception as e:
        logger.error(f"Scorer load failed: {e}")

    try:
        load_counter_gen()
        _model_state["counter_gen"] = True
    except Exception as e:
        logger.error(f"Counter-gen load failed: {e}")

    # Create DB tables
    try:
        await create_tables()
        logger.info("✅ Database tables ready")
    except Exception as e:
        logger.error(f"DB table creation failed: {e}")

    logger.info("✅ ArgueWell API ready")
    yield

    # Cleanup
    logger.info("🛑 ArgueWell API shutting down...")
    await close_redis()


app = FastAPI(
    title="ArgueWell API",
    description="Argument mining and counter-argument generation API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(analyze.router, prefix="/api/v1", tags=["Analysis"])
app.include_router(history.router, prefix="/api/v1", tags=["History"])
app.include_router(feedback.router, prefix="/api/v1", tags=["Feedback"])


@app.get("/api/v1/health", response_model=HealthResponse, tags=["Health"])
async def health_check() -> HealthResponse:
    redis_ok = await ping_redis()
    db_ok = await ping_db()

    return HealthResponse(
        status="ok" if all([redis_ok, db_ok]) else "degraded",
        environment=settings.app_env,
        device=settings.device,
        models_loaded=_model_state,
        redis_ok=redis_ok,
        db_ok=db_ok,
    )


@app.get("/", tags=["Root"])
async def root():
    return {"message": "ArgueWell API", "docs": "/docs", "health": "/api/v1/health"}
