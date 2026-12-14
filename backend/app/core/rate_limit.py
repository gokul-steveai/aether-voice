import time
from collections import defaultdict, deque

from fastapi import Request

from app.core.config import settings
from app.core.exceptions import RateLimitAppError


class SlidingWindowRateLimiter:
    def __init__(
        self,
        max_requests: int,
        window_seconds: int = 60,
        max_keys: int = 10_000,
    ) -> None:
        self._max_requests = max_requests
        self._window = window_seconds
        self._max_keys = max_keys
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._check_count = 0

    def _evict_stale(self, now: float, *, target_size: int | None = None) -> None:
        cutoff = now - self._window
        stale_keys = [
            k for k, bucket in self._hits.items() if not bucket or bucket[-1] < cutoff
        ]
        for k in stale_keys:
            del self._hits[k]

        limit = self._max_keys if target_size is None else target_size
        if len(self._hits) > limit:
            overflow = len(self._hits) - limit
            for k in list(self._hits.keys())[:overflow]:
                del self._hits[k]

    def check(self, key: str) -> None:
        now = time.monotonic()
        self._check_count += 1
        if len(self._hits) >= self._max_keys and key not in self._hits:
            self._evict_stale(now, target_size=max(0, self._max_keys - 1))
        elif self._check_count % 250 == 0:
            self._evict_stale(now)

        bucket = self._hits[key]
        cutoff = now - self._window
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self._max_requests:
            raise RateLimitAppError("Rate limit exceeded. Please try again shortly.")
        bucket.append(now)

    def reset(self) -> None:
        self._hits.clear()
        self._check_count = 0


chat_rate_limiter = SlidingWindowRateLimiter(
    max_requests=settings.RATE_LIMIT_CHAT_PER_MINUTE
)


def extract_client_key(request: Request) -> str:
    if settings.TRUST_PROXY_HEADERS:
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            first_ip = forwarded.split(",")[0].strip()
            if first_ip:
                return first_ip
    return request.client.host if request.client else "unknown"


def rate_limit_chat(request: Request) -> None:
    chat_rate_limiter.check(extract_client_key(request))
