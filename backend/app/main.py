"""FastAPI application for the Launchboard backend."""

from __future__ import annotations

import logging
from functools import lru_cache

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.requests import ClientDisconnect

from app.config import Settings, load_settings
from app.gemini_service import GeminiBoardSummarizer, SummaryServiceError
from app.schemas import (
    HealthResponse,
    SummaryRequest,
    SummaryResponse,
    calculate_counts,
)

logger = logging.getLogger("launchboard.api")


def get_settings() -> Settings:
    """FastAPI dependency returning current runtime settings."""
    return load_settings()


@lru_cache(maxsize=4)
def _cached_summarizer(settings: Settings) -> GeminiBoardSummarizer:
    return GeminiBoardSummarizer(settings=settings)


def get_summarizer(settings: Settings = Depends(get_settings)) -> GeminiBoardSummarizer:
    """FastAPI dependency returning a cached board summarizer per settings."""
    return _cached_summarizer(settings)


def _format_validation_error(exc: RequestValidationError) -> tuple[str, str]:
    """Extract a safe, frontend-friendly error code and message without echoing board input."""
    errors = exc.errors()
    if not errors:
        return "validation_error", "Invalid request payload."

    first = errors[0]
    error_type = str(first.get("type", ""))
    if error_type == "json_invalid":
        return "invalid_json", "Request body must be valid JSON."

    location = ".".join(str(part) for part in first.get("loc", ()) if part != "body")
    message = str(first.get("msg", "Invalid value.")).removeprefix("Value error, ")

    lowered = message.lower()
    if "exceeds the limit of" in lowered:
        return "board_too_large", message

    detail = f"{location}: {message}" if location else message
    return "validation_error", detail


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application."""
    initial_settings = settings or load_settings()

    app = FastAPI(
        title="Launchboard API",
        version="1.0.0",
        description="AI board summary backend for the Launchboard Kanban app.",
    )

    if settings is not None:
        app.dependency_overrides[get_settings] = lambda: settings

    @app.middleware("http")
    async def enforce_request_size_limit(request: Request, call_next):
        max_bytes = initial_settings.max_request_bytes
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                if int(content_length) > max_bytes:
                    return JSONResponse(
                        status_code=413,
                        content={
                            "error": "payload_too_large",
                            "detail": (
                                "Board payload is too large to summarize "
                                f"(maximum {max_bytes // 1024} KB)."
                            ),
                        },
                    )
            except ValueError:
                return JSONResponse(
                    status_code=400,
                    content={
                        "error": "invalid_content_length",
                        "detail": "Invalid Content-Length header.",
                    },
                )

        if request.method == "POST":
            try:
                body = await request.body()
            except ClientDisconnect:
                return JSONResponse(
                    status_code=400,
                    content={
                        "error": "client_disconnected",
                        "detail": "Request closed before the board payload finished uploading.",
                    },
                )
            if len(body) > max_bytes:
                return JSONResponse(
                    status_code=413,
                    content={
                        "error": "payload_too_large",
                        "detail": (
                            "Board payload is too large to summarize "
                            f"(maximum {max_bytes // 1024} KB)."
                        ),
                    },
                )

        try:
            return await call_next(request)
        except Exception as exc:
            logger.error(
                "Unhandled error while serving %s (%s)",
                request.url.path,
                exc.__class__.__name__,
            )
            return JSONResponse(
                status_code=500,
                content={
                    "error": "internal_server_error",
                    "detail": "An unexpected server error occurred. Please try again.",
                },
            )

    # Register CORS last so it wraps all middleware and error responses.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(initial_settings.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(
        _request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        code_map = {
            400: "bad_request",
            404: "not_found",
            405: "method_not_allowed",
            413: "payload_too_large",
        }
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": code_map.get(exc.status_code, "http_error"),
                "detail": str(exc.detail) if exc.detail else "Request failed.",
            },
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        code, detail = _format_validation_error(exc)
        return JSONResponse(
            status_code=422,
            content={"error": code, "detail": detail},
        )

    @app.exception_handler(SummaryServiceError)
    async def handle_summary_service_error(
        _request: Request, exc: SummaryServiceError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": exc.code, "detail": exc.detail},
        )

    @app.get("/health", response_model=HealthResponse)
    async def health() -> HealthResponse:
        return HealthResponse(status="ok")

    @app.post("/api/summary", response_model=SummaryResponse)
    async def summarize_board(
        payload: SummaryRequest,
        summarizer: GeminiBoardSummarizer = Depends(get_summarizer),
    ) -> SummaryResponse:
        counts = calculate_counts(payload.board)

        if counts.total == 0:
            return SummaryResponse(
                counts=counts,
                completed=[],
                in_progress=[],
                next_steps=[],
            )

        summary = await summarizer.summarize(payload.board, counts)
        logger.info(
            "Generated board summary (total=%d, todo=%d, in_progress=%d, done=%d)",
            counts.total,
            counts.todo,
            counts.in_progress,
            counts.done,
        )
        return SummaryResponse(
            counts=counts,
            completed=summary.completed,
            in_progress=summary.in_progress,
            next_steps=summary.next_steps,
        )

    return app


app = create_app()
