import base64
import hashlib
import hmac
import json
import time
from collections.abc import Callable
from typing import Literal, cast

import bcrypt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.core.config import settings
from app.core.exceptions import ForbiddenAppError, UnauthorizedAppError

Role = Literal["guest", "user", "admin"]

_bearer_scheme = HTTPBearer(auto_error=False)


class Principal(BaseModel):
    id: str
    role: Role
    scope: str | None = None


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def verify_password(plain: str, expected: str) -> bool:
    if expected.startswith(("$2a$", "$2b$", "$2y$")):
        return bcrypt.checkpw(plain.encode("utf-8"), expected.encode("utf-8"))
    return hmac.compare_digest(plain, expected)


def create_access_token(
    sub: str,
    role: Role,
    *,
    scope: str | None = None,
    expires_minutes: int | None = None,
) -> str:
    ttl = (expires_minutes or settings.JWT_EXPIRE_MINUTES) * 60
    now = int(time.time())
    header = _b64url_encode(
        json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode()
    )
    payload_dict: dict[str, str | int] = {
        "sub": sub,
        "role": role,
        "iat": now,
        "exp": now + ttl,
    }
    if scope is not None:
        payload_dict["scope"] = scope
    payload = _b64url_encode(
        json.dumps(payload_dict, separators=(",", ":")).encode()
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(
        settings.JWT_SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256
    ).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Principal:
    parts = token.split(".")
    if len(parts) != 3:
        raise UnauthorizedAppError("Invalid authentication token")

    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(
        settings.JWT_SECRET_KEY.encode("utf-8"), signing_input, hashlib.sha256
    ).digest()

    try:
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(actual_sig, expected_sig):
            raise UnauthorizedAppError("Invalid token signature")
        payload = json.loads(_b64url_decode(payload_b64))
    except UnauthorizedAppError:
        raise
    except Exception as e:
        raise UnauthorizedAppError("Malformed authentication token") from e

    exp = payload.get("exp")
    if not isinstance(exp, int) or exp < int(time.time()):
        raise UnauthorizedAppError("Authentication token expired")

    role = payload.get("role")
    sub = payload.get("sub")
    if role not in {"guest", "user", "admin"} or not isinstance(sub, str):
        raise UnauthorizedAppError("Invalid token claims")

    scope = payload.get("scope")
    return Principal(
        id=sub,
        role=cast(Role, role),
        scope=scope if isinstance(scope, str) else None,
    )


def get_current_principal(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> Principal:
    if credentials is None or not credentials.credentials:
        raise UnauthorizedAppError()
    return decode_access_token(credentials.credentials)


def get_optional_principal(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> Principal:
    if credentials is None or not credentials.credentials:
        return Principal(id="anonymous", role="guest")
    return decode_access_token(credentials.credentials)


def require_role(*allowed_roles: Role) -> Callable[[Principal], Principal]:
    def _guard(principal: Principal = Depends(get_current_principal)) -> Principal:
        if principal.role not in allowed_roles:
            raise ForbiddenAppError(
                f"Role '{principal.role}' is not authorized for this resource"
            )
        return principal

    return _guard
