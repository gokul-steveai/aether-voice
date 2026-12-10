from __future__ import annotations

import hmac
import uuid

from app.core.config import settings
from app.core.exceptions import ForbiddenAppError, UnauthorizedAppError
from app.core.security import create_access_token, verify_password
from app.schemas.auth import TokenResponse


def _is_origin_allowed(origin: str | None) -> bool:
    if not settings.WIDGET_ALLOWED_ORIGINS:
        return True
    allowed = {
        item.strip().rstrip("/")
        for item in settings.WIDGET_ALLOWED_ORIGINS.split(",")
        if item.strip()
    }
    return bool(origin and origin.rstrip("/") in allowed)


class AuthService:
    def authenticate_admin(self, username: str, password: str) -> TokenResponse:
        username_ok = hmac.compare_digest(username, settings.ADMIN_USERNAME)
        password_ok = verify_password(password, settings.ADMIN_PASSWORD)
        if not (username_ok and password_ok):
            raise UnauthorizedAppError("Invalid username or password")

        token = create_access_token(sub=username, role="admin")
        return TokenResponse(
            access_token=token,
            role="admin",
            expires_in=settings.JWT_EXPIRE_MINUTES * 60,
        )

    def issue_widget_token(self, site_key: str, origin: str | None) -> TokenResponse:
        if not hmac.compare_digest(site_key, settings.WIDGET_SITE_KEY):
            raise ForbiddenAppError("Invalid widget site key")
        if not _is_origin_allowed(origin):
            raise ForbiddenAppError("Origin not allowed for widget access")

        guest_id = f"widget_{uuid.uuid4().hex[:12]}"
        token = create_access_token(
            sub=guest_id, role="guest", scope=origin or "widget"
        )
        return TokenResponse(
            access_token=token,
            role="guest",
            expires_in=settings.JWT_EXPIRE_MINUTES * 60,
        )
