from __future__ import annotations

import asyncio
import logging
import threading
from io import BytesIO
from typing import Protocol

import av
import numpy as np
import soundfile as sf
from av.container import InputContainer
from faster_whisper import WhisperModel

from app.core.config import settings

logger = logging.getLogger(__name__)

TARGET_SAMPLE_RATE = 16000


class STTServiceProtocol(Protocol):
    async def transcribe(
        self,
        audio_bytes: bytes,
        language: str | None = None,
    ) -> str: ...


def _has_cuda() -> bool:
    try:
        from torch import cuda

        return cuda.is_available()
    except ImportError:
        return False


def convert_to_wav(audio_bytes: bytes) -> bytes:
    """Decode incoming audio bytes and resample all frames to 16kHz mono PCM WAV."""
    if not audio_bytes:
        raise ValueError("Audio payload is empty")

    container: InputContainer | None = None
    for container_fmt in (None, "webm", "matroska", "mp3", "ogg", "opus", "wav"):
        try:
            container = av.open(BytesIO(audio_bytes), mode="r", format=container_fmt)
            break
        except av.FFmpegError:
            continue

    if container is None:
        raise ValueError("Could not decode audio format")

    resampler = av.AudioResampler(
        format="flt",
        layout="mono",
        rate=TARGET_SAMPLE_RATE,
    )
    chunks: list[np.ndarray] = []

    with container:
        if not container.streams.audio:
            raise ValueError("No audio stream found in file")
        for frame in container.decode(audio=0):
            for resampled in resampler.resample(frame):
                chunks.append(resampled.to_ndarray().reshape(-1))
        for flushed in resampler.resample(None):
            chunks.append(flushed.to_ndarray().reshape(-1))

    if not chunks:
        raise ValueError("Audio stream contained no decodable frames")

    mono_samples = np.concatenate(chunks).astype(np.float32, copy=False)
    output = BytesIO()
    sf.write(output, mono_samples, TARGET_SAMPLE_RATE, format="WAV", subtype="PCM_16")
    return output.getvalue()


class FasterWhisperSTTService:
    def __init__(
        self,
        model_name: str | None = None,
        beam_size: int | None = None,
        default_language: str | None = None,
    ) -> None:
        self._model_name = model_name or settings.STT_MODEL_NAME
        self._beam_size = beam_size or settings.STT_BEAM_SIZE
        self._default_language = default_language or settings.STT_LANGUAGE
        self._model: WhisperModel | None = None
        self._lock = threading.Lock()

    def _get_model(self) -> WhisperModel:
        with self._lock:
            if self._model is None:
                logger.info("Loading STT model: %s", self._model_name)
                self._model = WhisperModel(
                    self._model_name,
                    device="auto",
                    compute_type="float16" if _has_cuda() else "int8",
                )
            return self._model

    def _transcribe_sync(self, audio_bytes: bytes, language: str) -> str:
        wav_bytes = convert_to_wav(audio_bytes)
        model = self._get_model()
        segments, _ = model.transcribe(
            BytesIO(wav_bytes),
            language=language,
            beam_size=self._beam_size,
            vad_filter=True,
        )
        return "".join(segment.text for segment in segments).strip()

    async def transcribe(
        self,
        audio_bytes: bytes,
        language: str | None = None,
    ) -> str:
        lang = language or self._default_language
        loop = asyncio.get_running_loop()
        return await loop.run_in_executor(
            None,
            self._transcribe_sync,
            audio_bytes,
            lang,
        )
