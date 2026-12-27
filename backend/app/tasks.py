import asyncio
import logging
from collections.abc import Coroutine
from uuid import UUID

logger = logging.getLogger(__name__)


class SessionTasks:
    """Runs at most one background task for each session."""

    def __init__(self) -> None:
        self._tasks: dict[UUID, asyncio.Task[None]] = {}

    def __contains__(self, session_id: UUID) -> bool:
        return session_id in self._tasks

    def start(self, session_id: UUID, work: Coroutine[None, None, None]) -> None:
        self.stop(session_id)
        task = asyncio.create_task(work)
        self._tasks[session_id] = task
        task.add_done_callback(lambda done: self._on_done(session_id, done))

    def stop(self, session_id: UUID) -> None:
        if task := self._tasks.pop(session_id, None):
            task.cancel()

    async def close(self) -> None:
        tasks = list(self._tasks.values())
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)

    def _on_done(self, session_id: UUID, task: asyncio.Task[None]) -> None:
        if self._tasks.get(session_id) is task:
            del self._tasks[session_id]
        if not task.cancelled() and (error := task.exception()):
            logger.error("Background task failed for session %s", session_id, exc_info=error)
