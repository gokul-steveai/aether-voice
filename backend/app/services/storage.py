import asyncio
import os
import secrets
from pathlib import Path

from fastapi import UploadFile

from app.core.config import settings
from app.core.exceptions import PayloadTooLargeAppError, ValidationAppError

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md"}
CHUNK_READ_SIZE = 64 * 1024


def sanitize_filename(filename: str) -> str:
    basename = os.path.basename(filename)
    secure_prefix = secrets.token_hex(8)
    name, ext = os.path.splitext(basename)
    return f"{secure_prefix}_{name[:50]}{ext}"


def _write_chunks_sync(file_path: Path, chunks: list[bytes]) -> None:
    with open(file_path, "wb") as out:
        out.writelines(chunks)


async def read_upload_chunks(
    file: UploadFile,
    max_bytes: int,
    limit_label: str,
) -> list[bytes]:
    total_size = 0
    chunks: list[bytes] = []
    while chunk := await file.read(CHUNK_READ_SIZE):
        total_size += len(chunk)
        if total_size > max_bytes:
            raise PayloadTooLargeAppError(
                f"File too large. Maximum size: {limit_label}"
            )
        chunks.append(chunk)
    return chunks


async def save_upload_file(file: UploadFile) -> tuple[str, Path]:
    original_filename = file.filename or "uploaded_file"
    _, ext = os.path.splitext(original_filename.lower())
    if ext not in ALLOWED_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_EXTENSIONS))
        raise ValidationAppError(f"File type '{ext}' not allowed. Allowed: {allowed}")

    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)
    safe_filename = sanitize_filename(original_filename)
    file_path = upload_dir / safe_filename

    max_mb = settings.MAX_UPLOAD_BYTES // (1024 * 1024)
    chunks = await read_upload_chunks(file, settings.MAX_UPLOAD_BYTES, f"{max_mb} MB")

    loop = asyncio.get_running_loop()
    await loop.run_in_executor(None, _write_chunks_sync, file_path, chunks)
    return safe_filename, file_path
