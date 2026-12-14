from pathlib import Path

import pytest

from app.core.config import Settings
from app.core.exceptions import RateLimitAppError, ValidationAppError
from app.core.rate_limit import SlidingWindowRateLimiter
from app.services.document_parser import DocumentParser
from app.services.storage import sanitize_filename
from app.services.url_loader import parse_html_to_text, validate_public_url


def test_sanitize_filename_strips_traversal():
    result = sanitize_filename("../../secret/report.pdf")
    assert "/" not in result
    assert ".." not in result
    assert result.endswith("_report.pdf")


def test_document_parser_txt_and_empty(tmp_path: Path):
    parser = DocumentParser()

    txt_file = tmp_path / "sample.txt"
    txt_file.write_text("Hello RAG", encoding="utf-8")
    docs = parser.parse_file(str(txt_file))
    assert len(docs) == 1
    assert docs[0]["page_content"] == "Hello RAG"
    assert docs[0]["metadata"]["file_type"] == "txt"

    empty_file = tmp_path / "empty.md"
    empty_file.write_text("   \n  ", encoding="utf-8")
    assert parser.parse_file(str(empty_file)) == []


def test_document_parser_rejects_unknown_extension(tmp_path: Path):
    parser = DocumentParser()
    bad_file = tmp_path / "bad.bin"
    bad_file.write_bytes(b"\x00\x01")
    with pytest.raises(ValueError, match="Unsupported file extension"):
        parser.parse_file(str(bad_file))


def test_parse_html_to_text_extracts_title_and_ignores_scripts():
    html = (
        "<html><head><title>Docs Title</title><script>var x=1;</script></head>"
        "<body><h1>Heading</h1><p>Useful content.</p></body></html>"
    )
    text, title = parse_html_to_text(html)
    assert title == "Docs Title"
    assert "Heading" in text
    assert "Useful content." in text
    assert "var x=1" not in text


@pytest.mark.asyncio
async def test_validate_public_url_blocks_ssrf_targets():
    for blocked in (
        "http://127.0.0.1:8000/secret",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/internal",
        "http://localhost/admin",
        "file:///etc/passwd",
    ):
        with pytest.raises(ValidationAppError):
            await validate_public_url(blocked)


def test_rate_limiter_enforces_limit_and_evicts():
    limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=60, max_keys=2)
    limiter.check("ip1")
    limiter.check("ip1")
    with pytest.raises(RateLimitAppError):
        limiter.check("ip1")

    limiter.check("ip2")
    limiter.check("ip3")
    assert len(limiter._hits) <= 2


def test_production_settings_reject_default_secrets():
    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        Settings(APP_ENV="production")
