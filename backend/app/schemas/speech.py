from pydantic import BaseModel, Field


class STTResponse(BaseModel):
    transcript: str
    language: str | None = "en"


class TTSRequest(BaseModel):
    text: str = Field(min_length=1, max_length=10000)
    voice: str | None = None
    speed: float | None = Field(default=1.0, ge=0.5, le=2.0)
