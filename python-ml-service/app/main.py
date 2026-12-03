from __future__ import annotations

import time
import uuid

from fastapi import FastAPI, Request

from app.api.evaluation import router as evaluation_router
from app.api.explainability import router as explainability_router
from app.api.health import router as health_router
from app.api.prediction import router as prediction_router
from app.api.training import router as training_router
from app.config import configure_logging, get_settings

settings = get_settings()
logger = configure_logging(settings.ml_service_log_level)


def create_app() -> FastAPI:
    app = FastAPI(
        title="CareerPath AI — Python ML Microservice",
        description=(
            "Decision Tree career-classification and Explainable AI microservice operating on the 6 approved "
            "assessment skill proficiencies (Python, OOPs, Data Structures, Algorithms, SQL, Web Development)."
        ),
        version="1.1.0",
    )

    @app.middleware("http")
    async def correlation_and_timing_middleware(request: Request, call_next):
        correlation_id = request.headers.get("X-Correlation-Id") or str(uuid.uuid4())
        start = time.perf_counter()
        response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
        response.headers["X-Correlation-Id"] = correlation_id
        logger.info(
            "%s %s -> %s (%.2fms) cid=%s",
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
            correlation_id,
        )
        return response

    app.include_router(health_router)
    app.include_router(training_router)
    app.include_router(evaluation_router)
    app.include_router(prediction_router)
    app.include_router(explainability_router)
    return app


app = create_app()
