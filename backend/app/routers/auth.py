import hmac
import uuid

from fastapi import APIRouter, Depends, Request

from app.core.config import settings
from app.core.exceptions import ForbiddenAppError, UnauthorizedAppError
from app.core.rate_limit import rate_limit_chat
from app.core.security import (
    Principal,
    create_access_token,
    get_current_principal,
    verify_password,
)
from app.schemas.auth import (
    LoginRequest,
    PrincipalResponse,
    TokenResponse,
    WidgetTokenRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Auth"])


def _is_origin_allowed(origin: str | None) -> bool:
    if not settings.WIDGET_ALLOWED_ORIGINS:
        return True
    allowed = {
        item.strip().rstrip("/")
        for item in settings.WIDGET_ALLOWED_ORIGINS.split(",")
        if item.strip()
    }
    return bool(origin and origin.rstrip("/") in allowed)


@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest) -> TokenResponse:
    username_ok = hmac.compare_digest(request.username, settings.ADMIN_USERNAME)
    password_ok = verify_password(request.password, settings.ADMIN_PASSWORD)
    if not (username_ok and password_ok):
        raise UnauthorizedAppError("Invalid username or password")

    token = create_access_token(sub=request.username, role="admin")
    return TokenResponse(
        access_token=token,
        role="admin",
        expires_in=settings.JWT_EXPIRE_MINUTES * 60,
    )


@router.post(
    "/widget-token",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit_chat)],
)
async def issue_widget_token(
    body: WidgetTokenRequest,
    request: Request,
) -> TokenResponse:
    if not hmac.compare_digest(body.site_key, settings.WIDGET_SITE_KEY):
        raise ForbiddenAppError("Invalid widget site key")

    origin = request.headers.get("origin")
    if not _is_origin_allowed(origin):
        raise ForbiddenAppError("Origin not allowed for widget access")

    guest_id = f"widget_{uuid.uuid4().hex[:12]}"
    token = create_access_token(sub=guest_id, role="guest", scope=origin or "widget")
    return TokenResponse(
        access_token=token,
        role="guest",
        expires_in=settings.JWT_EXPIRE_MINUTES * 60,
    )


@router.get("/me", response_model=PrincipalResponse)
async def get_me(
    principal: Principal = Depends(get_current_principal),
) -> PrincipalResponse:
    return PrincipalResponse(
        id=principal.id,
        role=principal.role,
        scope=principal.scope,
    )
