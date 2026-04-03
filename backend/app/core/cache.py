import hashlib
import json
import logging
from typing import Any

import redis.asyncio as aioredis

from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

_redis_client: aioredis.Redis | None = None


async def get_redis() -> aioredis.Redis:
    global _redis_client
    if _redis_client is None:
        _redis_client = aioredis.from_url(
            settings.redis_url,
            encoding="utf-8",
            decode_responses=True,
        )
    return _redis_client


async def close_redis() -> None:
    global _redis_client
    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None


def make_cache_key(text: str, mode: str) -> str:
    """SHA256 of (text + mode) as cache key."""
    raw = f"{text}::{mode}"
    return f"arguewell:analysis:{hashlib.sha256(raw.encode()).hexdigest()}"


async def cache_get(key: str) -> dict[str, Any] | None:
    try:
        client = await get_redis()
        value = await client.get(key)
        if value:
            logger.debug(f"Cache HIT: {key[:20]}...")
            return json.loads(value)
    except Exception as e:
        logger.warning(f"Cache GET failed: {e}")
    return None


async def cache_set(
    key: str, data: dict[str, Any], ttl: int | None = None
) -> None:
    try:
        client = await get_redis()
        ttl = ttl or settings.cache_ttl
        await client.setex(key, ttl, json.dumps(data))
        logger.debug(f"Cache SET: {key[:20]}... TTL={ttl}s")
    except Exception as e:
        logger.warning(f"Cache SET failed: {e}")


async def ping_redis() -> bool:
    try:
        client = await get_redis()
        return await client.ping()
    except Exception:
        return False
