from __future__ import annotations

import asyncio
import logging
from io import BytesIO
from pathlib import Path
from typing import Protocol

import numpy as np
import soundfile as sf

from app.core.config import settings

logger = logging.getLogger(__name__)

AVAILABLE_VOICES = {
    "en_US-lessac-medium": "en_US-lessac-medium",
    "en_US-cmu_arctic_bz2-medium": "en_US-cmu_arctic_bz2-medium",
}


class TTSServiceProtocol(Protocol):
    async def synthesize(
        self,
        text: str,
        voice: str | None = None,
        speed: float = 1.0,
    ) -> bytes: ...


def generate_fallback_audio(text: str, speed: float = 1.0) -> bytes:
    sample_rate = 24000
    words = text.split()
    duration = max(0.2, (len(words) * 0.35) / max(0.1, speed))

    t = np.linspace(0, duration, int(sample_rate * duration), dtype=np.float32)
    base_freq = 220.0
    audio = (
        0.3 * np.sin(2 * np.pi * base_freq * t)
        + 0.15 * np.sin(2 * np.pi * base_freq * 1.5 * t)
        + 0.1 * np.sin(2 * np.pi * base_freq * 2.0 * t)
    )

    fade_len = int(sample_rate * 0.01)
    if len(audio) > fade_len * 2:
        audio[:fade_len] *= np.linspace(0, 1, fade_len)
        audio[-fade_len:] *= np.linspace(1, 0, fade_len)

    output = BytesIO()
    sf.write(output, audio, sample_rate, format="WAV")
    return output.getvalue()


class PiperTTSService:
    def __init__(
        self,
        model_dir: str | None = None,
        default_voice: str | None = None,
    ) -> None:
        self._model_dir = Path(model_dir or settings.TTS_MODEL_DIR)
        self._default_voice = default_voice or settings.TTS_VOICE

    def _synthesize_sync(self, text: str, voice: str, speed: float) -> bytes:
        model_path = self._model_dir / f"{voice}.onnx"
        if model_path.exists():
            try:
                import piper

                with piper.load_voice(str(model_path)) as voice_obj:
                    return bytes(voice_obj.synthesize(text, speed=speed))
            except ImportError:
                logger.debug("Piper TTS unavailable; using fallback audio tone")

        return generate_fallback_audio(text, speed)

    async def synthesize(
        self,
        text: str,
        voice: str | None = None,
        speed: float = 1.0,
    ) -> bytes:
        selected_voice = voice or self._default_voice
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(
            None,
            self._synthesize_sync,
            text,
            selected_voice,
            speed,
        )


def get_available_voices() -> list[str]:
    return list(AVAILABLE_VOICES.keys())
