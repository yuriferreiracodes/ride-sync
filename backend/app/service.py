import asyncio
import logging
import time
from uuid import UUID

from redis.exceptions import RedisError

from app.agent import (
    Action,
    AgentError,
    Decision,
    DriverAgent,
    describe_decision,
    fallback_decision,
)
from app.config import Settings
from app.domain import (
    LogEntry,
    LogSource,
    Quote,
    RideError,
    RideStatus,
    Role,
    Session,
    calculate_fare_cents,
)
from app.messages import (
    AcceptRide,
    AutopilotEvent,
    CancelRide,
    Command,
    CompleteTrip,
    MotionEvent,
    RateRide,
    RequestRide,
    SendMessage,
    SessionEvent,
    SetAutopilot,
    SetOnline,
    StartTrip,
)
from app.repository import Repository
from app.routing import OsrmRouter
from app.store import SessionStore
from app.tasks import SessionTasks

START_PLACE_ID = "bayfront-park"
START_DRIVER_LOCATION = (-80.1975, 25.7770)
PICKUP_WAIT_SECONDS = 20
TURN_ON_AUTOPILOT = SetAutopilot(type="set_autopilot", enabled=True)

COMMAND_BY_ACTION: dict[Action, Command] = {
    Action.ACCEPT: AcceptRide(type="accept_ride"),
    Action.DECLINE: CancelRide(type="cancel_ride"),
    Action.START: StartTrip(type="start_trip"),
    Action.COMPLETE: CompleteTrip(type="complete_trip"),
}

logger = logging.getLogger(__name__)


class RideService:
    def __init__(
        self,
        store: SessionStore,
        repository: Repository,
        router: OsrmRouter,
        agent: DriverAgent,
        settings: Settings,
    ) -> None:
        self._store = store
        self._repository = repository
        self._router = router
        self._agent = agent
        self._speed = settings.simulation_speed
        self._tick_seconds = settings.simulation_tick_seconds
        self._drives = SessionTasks()
        self._autopilots = SessionTasks()

    async def open_session(self, session_id: UUID) -> Session:
        async with self._store.lock(session_id):
            session = await self._store.get(session_id)
            if session is None:
                place = await self._repository.find_place(START_PLACE_ID)
                session = Session.new(session_id, place, START_DRIVER_LOCATION)
                await self._store.save(session)
            # A server restart stops the background work, so continue it here.
            if session_id not in self._drives:
                self._sync_drive(session)
            if session_id not in self._autopilots:
                self._sync_autopilot(session)
            return session

    async def quote(self, session: Session, place_id: str) -> Quote:
        dropoff = await self._repository.find_place(place_id)
        if dropoff is None or dropoff.id == session.passenger_place.id:
            raise RideError("Choose a different destination.")

        pickup = session.passenger_place
        trip_route, pickup_route = await asyncio.gather(
            self._router.route(pickup.location, dropoff.location),
            self._router.route(session.driver.location, pickup.location),
        )
        return Quote(
            pickup=pickup,
            dropoff=dropoff,
            trip_route=trip_route,
            pickup_route=pickup_route,
            fare_cents=calculate_fare_cents(trip_route),
        )

    async def handle(self, session_id: UUID, role: Role, command: Command) -> None:
        async with self._store.lock(session_id):
            session = await self._load(session_id)
            new_request = session.ride and session.ride.status is RideStatus.REQUESTED
            await self._apply(session, role, command)
            declined = bool(new_request) and role is Role.DRIVER
            session.add_log(_describe(role, command, session, declined))
            await self._commit(session)
            self._sync_drive(session)
            self._sync_autopilot(session)
            if command == TURN_ON_AUTOPILOT and session_id not in self._autopilots:
                self._autopilots.start(session_id, self._warm_up(session_id))

    async def close(self) -> None:
        await asyncio.gather(self._drives.close(), self._autopilots.close())

    async def _apply(self, session: Session, role: Role, command: Command) -> None:
        now = time.time()
        match command:
            case RequestRide(place_id=place_id):
                session.ensure_no_active_ride()
                session.request_ride(await self.quote(session, place_id))
            case CancelRide():
                motion = session.ride.motion_at(now, self._speed) if session.ride else None
                session.cancel(role, motion)
            case RateRide(stars=stars):
                session.rate(stars)
            case SetOnline(online=online):
                session.set_online(online)
            case SetAutopilot(enabled=enabled):
                session.driver.autopilot = enabled
            case SendMessage(text=text):
                session.add_message(role, text)
            case AcceptRide():
                session.accept(now)
            case StartTrip():
                session.start_trip(now)
            case CompleteTrip():
                session.complete_trip()

    async def _load(self, session_id: UUID) -> Session:
        session = await self._store.get(session_id)
        if session is None:
            raise RideError("This session has expired. Start a new one.")
        return session

    async def _commit(self, session: Session) -> None:
        if session.ride:
            await self._repository.save_ride(session.id, session.ride)
        await self._store.save(session)
        await self._store.publish(session.id, SessionEvent(session=session))

    def _sync_drive(self, session: Session) -> None:
        """Move the car while it has an active route."""
        if session.ride and session.ride.active_route:
            self._drives.start(session.id, self._drive(session))
        else:
            self._drives.stop(session.id)

    def _sync_autopilot(self, session: Session) -> None:
        """Think again after every change, so the autopilot never uses old facts."""
        if session.needs_autopilot:
            self._autopilots.start(session.id, self._run_autopilot(session))
        else:
            self._autopilots.stop(session.id)

    async def _drive(self, session: Session) -> None:
        while motion := session.ride.motion_at(time.time(), self._speed):
            try:
                await self._store.publish(session.id, MotionEvent(motion=motion))
            except RedisError as error:
                # Losing one position is fine: the next one comes in a moment.
                logger.warning("Position not sent for session %s: %r", session.id, error)
            if motion.progress >= 1:
                break
            await asyncio.sleep(self._tick_seconds)

        async with self._store.lock(session.id):
            session = await self._load(session.id)
            session.arrive()
            await self._commit(session)
            self._sync_autopilot(session)

    async def _warm_up(self, session_id: UUID) -> None:
        await self._store.publish(session_id, AutopilotEvent(state="loading"))
        try:
            await self._agent.warm_up()
            await self._store.publish(session_id, AutopilotEvent(state="ready"))
        except AgentError as error:
            await self._report_model_unavailable(session_id, error)

    async def _run_autopilot(self, session: Session) -> None:
        await self._store.publish(session.id, AutopilotEvent(state="thinking"))
        ride = session.ride
        try:
            await self._agent.warm_up()
            decision = await self._agent.decide(ride, ride.motion_at(time.time(), self._speed))
        except AgentError as error:
            await self._execute(session.id, fallback_decision(ride, str(error)))
            await self._report_model_unavailable(session.id, error)
            return

        await self._execute(session.id, decision)
        if decision.action is Action.WAIT:
            await asyncio.sleep(PICKUP_WAIT_SECONDS)
            await self._execute(session.id, fallback_decision(ride, "The wait is over."))

    async def _execute(self, session_id: UUID, decision: Decision) -> None:
        async with self._store.lock(session_id):
            session = await self._load(session_id)
            session.add_message(Role.DRIVER, decision.message)
            if command := COMMAND_BY_ACTION.get(decision.action):
                await self._apply(session, Role.DRIVER, command)
            session.add_log(describe_decision(decision, session.ride))
            await self._commit(session)
            self._sync_drive(session)

    async def _report_model_unavailable(self, session_id: UUID, error: AgentError) -> None:
        logger.warning(
            "Autopilot uses basic rules for session %s: %s %r", session_id, error, error.__cause__
        )
        await self._store.publish(session_id, AutopilotEvent(state="model_unavailable"))


def _describe(role: Role, command: Command, session: Session, declined: bool) -> LogEntry:
    """Say in the log what a person did."""
    outcome = None
    match command:
        case RequestRide():
            text = f"Requested a ride to {session.ride.dropoff.name}"
        case CancelRide() if declined:
            text, outcome = "Declined the ride", "declined"
        case CancelRide():
            text = "Cancelled the ride"
        case RateRide(stars=stars):
            text = f"Rated the ride {stars} of 5"
        case SetOnline(online=online):
            text = "Went online" if online else "Went offline"
        case SetAutopilot(enabled=enabled):
            text = f"Turned {'on' if enabled else 'off'} Autopilot"
        case SendMessage():
            text = "Sent a message"
        case AcceptRide():
            text, outcome = "Accepted the ride", "accepted"
        case StartTrip():
            text = "Started the trip"
        case CompleteTrip():
            text = "Completed the trip"
    return LogEntry(source=LogSource(role), text=text, outcome=outcome, command=command.type)
