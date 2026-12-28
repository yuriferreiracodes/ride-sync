import asyncio

import httpx
import pytest

from app.agent import DriverAgent
from app.config import Settings
from app.domain import LogSource, RideStatus, Role, Session
from app.messages import AcceptRide, CancelRide, Command, SetAutopilot
from app.service import RideService


class MemoryStore:
    def __init__(self, session: Session) -> None:
        self.session = session
        self._lock = asyncio.Lock()

    def lock(self, _: object) -> asyncio.Lock:
        return self._lock

    async def get(self, _: object) -> Session:
        return self.session

    async def save(self, session: Session) -> None:
        self.session = session

    async def publish(self, *_: object) -> None:
        pass


class NoRepository:
    async def save_ride(self, *_: object) -> None:
        pass


def make_service(session: Session) -> RideService:
    """Build a service whose model is always offline."""
    transport = httpx.MockTransport(lambda _: httpx.Response(500))
    agent = DriverAgent(httpx.AsyncClient(transport=transport, base_url="http://ollama"), "model")
    return RideService(MemoryStore(session), NoRepository(), None, agent, Settings())


@pytest.mark.parametrize(
    ("role", "command", "text", "outcome"),
    [
        (Role.DRIVER, AcceptRide(type="accept_ride"), "Accepted the ride", "accepted"),
        (Role.DRIVER, CancelRide(type="cancel_ride"), "Declined the ride", "declined"),
        (Role.PASSENGER, CancelRide(type="cancel_ride"), "Cancelled the ride", None),
    ],
)
async def test_log_says_what_a_person_did(
    requested: Session, role: Role, command: Command, text: str, outcome: str | None
) -> None:
    service = make_service(requested)
    await service.handle(requested.id, role, command)
    await service.close()

    entry = requested.log[-1]
    assert (entry.source, entry.text, entry.outcome) == (LogSource(role), text, outcome)


async def test_log_says_when_the_ai_acts(requested: Session) -> None:
    service = make_service(requested)
    turn_on = SetAutopilot(type="set_autopilot", enabled=True)
    await service.handle(requested.id, Role.DRIVER, turn_on)
    async with asyncio.timeout(1):
        while requested.ride.status is RideStatus.REQUESTED:
            await asyncio.sleep(0.01)
    await service.close()

    assert [(entry.source, entry.text) for entry in requested.log] == [
        (LogSource.DRIVER, "Turned on Autopilot"),
        (LogSource.AI, "Accepted the ride"),
    ]
