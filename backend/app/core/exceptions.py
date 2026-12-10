from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.core.logging import request_id_ctx


class AppError(Exception):
    def __init__(
        self,
        message: str,
        *,
        code: str = "INTERNAL_ERROR",
        status_code: int = 500,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class ValidationAppError(AppError):
    def __init__(self, message: str, code: str = "VALIDATION_ERROR") -> None:
        super().__init__(message, code=code, status_code=400)


class NotFoundAppError(AppError):
    def __init__(self, message: str, code: str = "NOT_FOUND") -> None:
        super().__init__(message, code=code, status_code=404)


class PayloadTooLargeAppError(AppError):
    def __init__(self, message: str, code: str = "PAYLOAD_TOO_LARGE") -> None:
        super().__init__(message, code=code, status_code=413)


class UpstreamServiceAppError(AppError):
    def __init__(self, message: str, code: str = "UPSTREAM_ERROR") -> None:
        super().__init__(message, code=code, status_code=502)


class UnauthorizedAppError(AppError):
    def __init__(self, message: str = "Authentication required") -> None:
        super().__init__(message, code="UNAUTHORIZED", status_code=401)


class ForbiddenAppError(AppError):
    def __init__(self, message: str = "Insufficient permissions") -> None:
        super().__init__(message, code="FORBIDDEN", status_code=403)


class RateLimitAppError(AppError):
    def __init__(self, message: str = "Too many requests") -> None:
        super().__init__(message, code="RATE_LIMITED", status_code=429)


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "request_id": request_id_ctx.get(),
                }
            },
        )
