import time
from collections import defaultdict, deque

from fastapi import Request

from app.core.config import settings
from app.core.exceptions import RateLimitAppError


class SlidingWindowRateLimiter:
    def __init__(self, max_requests: int, window_seconds: int = 60) -> None:
        self._max_requests = max_requests
        self._window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        bucket = self._hits[key]
        cutoff = now - self._window
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self._max_requests:
            raise RateLimitAppError("Rate limit exceeded. Please try again shortly.")
        bucket.append(now)

    def reset(self) -> None:
        self._hits.clear()


chat_rate_limiter = SlidingWindowRateLimiter(
    max_requests=settings.RATE_LIMIT_CHAT_PER_MINUTE
)


def rate_limit_chat(request: Request) -> None:
    client_host = request.client.host if request.client else "unknown"
    chat_rate_limiter.check(client_host)
