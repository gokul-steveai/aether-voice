from pydantic import BaseModel, Field

from app.core.security import Role


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)


class WidgetTokenRequest(BaseModel):
    site_key: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: Role
    expires_in: int


class PrincipalResponse(BaseModel):
    id: str
    role: Role
    scope: str | None = None
