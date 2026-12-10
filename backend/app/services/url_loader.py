from html.parser import HTMLParser
from typing import Any
from urllib.parse import urlparse

import httpx

from app.core.exceptions import UpstreamServiceAppError, ValidationAppError

MAX_URL_BYTES = 2 * 1024 * 1024  # 2 MB
SKIP_TAGS = {"script", "style", "noscript", "svg"}


class _HTMLTextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self._chunks: list[str] = []
        self._title_chunks: list[str] = []
        self._skip_depth = 0
        self._in_title = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag_lower = tag.lower()
        if tag_lower in SKIP_TAGS:
            self._skip_depth += 1
        elif tag_lower == "title":
            self._in_title = True

    def handle_endtag(self, tag: str) -> None:
        tag_lower = tag.lower()
        if tag_lower in SKIP_TAGS and self._skip_depth > 0:
            self._skip_depth -= 1
        elif tag_lower == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        text = data.strip()
        if not text:
            return
        if self._in_title:
            self._title_chunks.append(text)
        elif self._skip_depth == 0:
            self._chunks.append(text)

    @property
    def title(self) -> str | None:
        joined = " ".join(self._title_chunks).strip()
        return joined or None

    @property
    def text(self) -> str:
        return "\n".join(self._chunks)


def parse_html_to_text(html: str) -> tuple[str, str | None]:
    parser = _HTMLTextExtractor()
    parser.feed(html)
    parser.close()
    return parser.text, parser.title


async def fetch_url_document(url: str) -> dict[str, Any]:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValidationAppError("URL must be a valid http or https address")

    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            response = await client.get(url)
            response.raise_for_status()
    except httpx.HTTPStatusError as e:
        raise UpstreamServiceAppError(
            f"Failed to fetch URL (HTTP {e.response.status_code})"
        ) from e
    except httpx.HTTPError as e:
        raise UpstreamServiceAppError(f"Failed to fetch URL: {e}") from e

    if len(response.content) > MAX_URL_BYTES:
        raise ValidationAppError("URL content exceeds 2 MB limit")

    content_type = response.headers.get("content-type", "").lower()
    raw_text = response.text
    title: str | None = None

    if "html" in content_type or "<html" in raw_text[:500].lower():
        text, title = parse_html_to_text(raw_text)
    else:
        text = raw_text

    return {
        "page_content": text,
        "metadata": {
            "source": url,
            "url": url,
            "title": title or url,
            "file_type": "url",
        },
    }
