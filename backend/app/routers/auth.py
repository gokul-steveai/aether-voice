from fastapi import APIRouter, Depends, Request

from app.core.dependencies import get_auth_service
from app.core.rate_limit import rate_limit_chat
from app.core.security import Principal, get_current_principal
from app.schemas.auth import (
    LoginRequest,
    PrincipalResponse,
    TokenResponse,
    WidgetTokenRequest,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/api/auth", tags=["Auth"])


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit_chat)],
)
async def login(
    request: LoginRequest,
    service: AuthService = Depends(get_auth_service),
) -> TokenResponse:
    return service.authenticate_admin(request.username, request.password)


@router.post(
    "/widget-token",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit_chat)],
)
async def issue_widget_token(
    body: WidgetTokenRequest,
    request: Request,
    service: AuthService = Depends(get_auth_service),
) -> TokenResponse:
    return service.issue_widget_token(body.site_key, request.headers.get("origin"))


@router.get("/me", response_model=PrincipalResponse)
async def get_me(
    principal: Principal = Depends(get_current_principal),
) -> PrincipalResponse:
    return PrincipalResponse(
        id=principal.id,
        role=principal.role,
        scope=principal.scope,
    )
