from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from uuid import UUID

from pydantic import BaseModel
from redis.asyncio import Redis
from redis.asyncio.client import PubSub
from redis.asyncio.lock import Lock

from app.domain import Session

LOCK_TIMEOUT_SECONDS = 30


class SessionStore:
    """Keeps live sessions in Redis and sends their events to both apps."""

    def __init__(self, redis: Redis, ttl_seconds: int) -> None:
        self._redis = redis
        self._ttl_seconds = ttl_seconds

    def lock(self, session_id: UUID) -> Lock:
        return self._redis.lock(f"session:{session_id}:lock", timeout=LOCK_TIMEOUT_SECONDS)

    async def get(self, session_id: UUID) -> Session | None:
        data = await self._redis.get(f"session:{session_id}")
        return Session.model_validate_json(data) if data else None

    async def save(self, session: Session) -> None:
        await self._redis.set(
            f"session:{session.id}", session.model_dump_json(), ex=self._ttl_seconds
        )

    async def publish(self, session_id: UUID, event: BaseModel) -> None:
        await self._redis.publish(_channel(session_id), event.model_dump_json())

    @asynccontextmanager
    async def subscribe(self, session_id: UUID) -> AsyncIterator[PubSub]:
        async with self._redis.pubsub() as pubsub:
            await pubsub.subscribe(_channel(session_id))
            yield pubsub


def _channel(session_id: UUID) -> str:
    return f"session:{session_id}:events"
