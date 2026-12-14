import asyncio
import ipaddress
import socket
from html.parser import HTMLParser
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx

from app.core.exceptions import UpstreamServiceAppError, ValidationAppError

MAX_URL_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_REDIRECTS = 3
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


def _is_disallowed_ip(raw_ip: str) -> bool:
    addr = ipaddress.ip_address(raw_ip)
    return (
        addr.is_private
        or addr.is_loopback
        or addr.is_link_local
        or addr.is_multicast
        or addr.is_reserved
        or addr.is_unspecified
    )


async def validate_public_url(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValidationAppError("URL must be a valid http or https address")

    hostname = parsed.hostname
    if not hostname:
        raise ValidationAppError("URL must include a valid hostname")

    if hostname.lower() in {"localhost", "localhost.localdomain"}:
        raise ValidationAppError("Access to internal or local addresses is forbidden")

    try:
        if _is_disallowed_ip(hostname):
            raise ValidationAppError("Access to private or loopback IP is forbidden")
        return
    except ValueError:
        pass

    loop = asyncio.get_running_loop()
    try:
        infos = await loop.run_in_executor(
            None,
            socket.getaddrinfo,
            hostname,
            None,
            socket.AF_UNSPEC,
            socket.SOCK_STREAM,
        )
    except socket.gaierror as e:
        raise UpstreamServiceAppError(f"Could not resolve hostname: {hostname}") from e

    for info in infos:
        ip_str = str(info[4][0])
        if _is_disallowed_ip(ip_str):
            raise ValidationAppError("URL resolves to a private or internal IP address")


async def fetch_url_document(url: str) -> dict[str, Any]:
    current_url = url
    async with httpx.AsyncClient(timeout=15.0, follow_redirects=False) as client:
        for _ in range(MAX_REDIRECTS + 1):
            await validate_public_url(current_url)
            try:
                response = await client.get(current_url)
            except httpx.HTTPError as e:
                raise UpstreamServiceAppError(f"Failed to fetch URL: {e}") from e

            if response.is_redirect and "location" in response.headers:
                current_url = urljoin(current_url, response.headers["location"])
                continue

            try:
                response.raise_for_status()
            except httpx.HTTPStatusError as e:
                raise UpstreamServiceAppError(
                    f"Failed to fetch URL (HTTP {e.response.status_code})"
                ) from e
            break
        else:
            raise UpstreamServiceAppError("Too many redirects while fetching URL")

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
            "source": current_url,
            "url": current_url,
            "title": title or current_url,
            "file_type": "url",
        },
    }
