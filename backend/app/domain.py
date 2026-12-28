"""Ride rules. This module has no I/O, so every rule is easy to test."""

from enum import StrEnum
from time import time
from typing import Literal, Self
from uuid import UUID, uuid4

from pydantic import BaseModel, Field

from app.geo import Coordinates, locate_along

METERS_PER_MILE = 1609.344

# Fares are in US dollars.
BASE_FARE_CENTS = 300
FARE_CENTS_PER_MILE = 120
FARE_CENTS_PER_MINUTE = 30

MAX_LOG_ENTRIES = 50


class RideError(Exception):
    """An action that the ride rules do not allow. The message is shown to the user."""


class Role(StrEnum):
    PASSENGER = "passenger"
    DRIVER = "driver"


class RideStatus(StrEnum):
    REQUESTED = "requested"
    TO_PICKUP = "to_pickup"
    AT_PICKUP = "at_pickup"
    IN_PROGRESS = "in_progress"
    AT_DROPOFF = "at_dropoff"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


FINISHED = {RideStatus.COMPLETED, RideStatus.CANCELLED}
NEEDS_DRIVER_ACTION = {RideStatus.REQUESTED, RideStatus.AT_PICKUP, RideStatus.AT_DROPOFF}
CANCELLABLE = {RideStatus.REQUESTED, RideStatus.TO_PICKUP, RideStatus.AT_PICKUP}


class Place(BaseModel):
    id: str
    name: str
    address: str
    location: Coordinates


class RouteStep(BaseModel):
    instruction: str
    maneuver: str
    starts_at_m: float


class Route(BaseModel):
    path: list[Coordinates]
    distance_m: float
    duration_s: float
    steps: list[RouteStep]


class Quote(BaseModel):
    pickup: Place
    dropoff: Place
    trip_route: Route
    pickup_route: Route
    fare_cents: int


class ChatMessage(BaseModel):
    sender: Role
    text: str


class Motion(BaseModel):
    """Where the car is on its current route."""

    location: Coordinates
    heading: float
    progress: float
    remaining_m: float
    remaining_s: float


class Ride(Quote):
    id: UUID = Field(default_factory=uuid4)
    status: RideStatus = RideStatus.REQUESTED
    moving_since: float | None = None
    cancelled_by: Role | None = None
    rating: int | None = None
    messages: list[ChatMessage] = []

    @property
    def waits_for_reply(self) -> bool:
        return bool(self.messages) and self.messages[-1].sender is Role.PASSENGER

    @property
    def active_route(self) -> Route | None:
        match self.status:
            case RideStatus.TO_PICKUP:
                return self.pickup_route
            case RideStatus.IN_PROGRESS:
                return self.trip_route
            case _:
                return None

    def motion_at(self, now: float, speed: float) -> Motion | None:
        route = self.active_route
        if route is None or self.moving_since is None:
            return None

        elapsed = (now - self.moving_since) * speed
        progress = min(elapsed / route.duration_s, 1.0) if route.duration_s > 0 else 1.0
        location, heading = locate_along(route.path, progress)
        return Motion(
            location=location,
            heading=heading,
            progress=progress,
            remaining_m=route.distance_m * (1 - progress),
            remaining_s=route.duration_s * (1 - progress),
        )


class Driver(BaseModel):
    location: Coordinates
    heading: float = 0
    online: bool = True
    autopilot: bool = False
    trips: int = 0
    earnings_cents: int = 0


class LogSource(StrEnum):
    PASSENGER = "passenger"
    DRIVER = "driver"
    AI = "ai"
    RIDE = "ride"


class DecisionDetails(BaseModel):
    """Technical facts about one AI decision. A basic rule has no time or tokens."""

    options: list[str]
    seconds: float | None = None
    tokens_read: int = 0
    tokens_written: int = 0


class LogEntry(BaseModel):
    at: float = Field(default_factory=time)
    source: LogSource
    text: str
    reason: str = ""
    outcome: Literal["accepted", "declined"] | None = None
    command: str | None = None
    ride_status: RideStatus | None = None
    decision: DecisionDetails | None = None


class Session(BaseModel):
    """One simulation: one passenger, one driver, and their current ride."""

    id: UUID
    passenger_place: Place
    driver: Driver
    ride: Ride | None = None
    log: list[LogEntry] = []

    @property
    def needs_autopilot(self) -> bool:
        """Tell if the autopilot has something to do or to answer now."""
        ride = self.ride
        if not (self.driver.autopilot and self.driver.online and ride):
            return False
        return ride.status in NEEDS_DRIVER_ACTION or (
            ride.status not in FINISHED and ride.waits_for_reply
        )

    def request_ride(self, quote: Quote) -> None:
        self.ensure_no_active_ride()
        self.ride = Ride(**dict(quote))

    def set_online(self, online: bool) -> None:
        if self.ride and self.ride.status not in FINISHED | {RideStatus.REQUESTED}:
            raise RideError("Finish the current ride first.")
        self.driver.online = online

    def accept(self, now: float) -> None:
        ride = self._ride_in(RideStatus.REQUESTED)
        if not self.driver.online:
            raise RideError("Go online to accept rides.")
        ride.status = RideStatus.TO_PICKUP
        ride.moving_since = now

    def start_trip(self, now: float) -> None:
        ride = self._ride_in(RideStatus.AT_PICKUP)
        ride.status = RideStatus.IN_PROGRESS
        ride.moving_since = now

    def arrive(self) -> None:
        ride = self._ride_in(RideStatus.TO_PICKUP, RideStatus.IN_PROGRESS)
        self.driver.location, self.driver.heading = locate_along(ride.active_route.path, 1.0)
        if ride.status is RideStatus.TO_PICKUP:
            ride.status = RideStatus.AT_PICKUP
            self._log_arrival(ride.pickup, "This is the pickup.")
        else:
            ride.status = RideStatus.AT_DROPOFF
            self.passenger_place = ride.dropoff
            self._log_arrival(ride.dropoff, "This is the destination.")
        ride.moving_since = None

    def complete_trip(self) -> None:
        ride = self._ride_in(RideStatus.AT_DROPOFF)
        ride.status = RideStatus.COMPLETED
        self.driver.trips += 1
        self.driver.earnings_cents += ride.fare_cents

    def cancel(self, role: Role, motion: Motion | None) -> None:
        ride = self._ride_in(*CANCELLABLE)
        if motion:
            self.driver.location = motion.location
            self.driver.heading = motion.heading
        ride.status = RideStatus.CANCELLED
        ride.cancelled_by = role
        ride.moving_since = None

    def rate(self, stars: int) -> None:
        ride = self._ride_in(RideStatus.COMPLETED)
        if ride.rating is not None:
            raise RideError("You already rated this ride.")
        ride.rating = stars

    def add_message(self, sender: Role, text: str) -> None:
        if self.ride is None or self.ride.status in FINISHED:
            raise RideError("The chat is closed.")
        self.ride.messages.append(ChatMessage(sender=sender, text=text))

    def add_log(self, entry: LogEntry) -> None:
        entry.ride_status = self.ride.status if self.ride else None
        self.log = [*self.log, entry][-MAX_LOG_ENTRIES:]

    def ensure_no_active_ride(self) -> None:
        if self.ride and self.ride.status not in FINISHED:
            raise RideError("You already have an active ride.")

    def _log_arrival(self, place: Place, reason: str) -> None:
        text = f"Arrived at {place.name}"
        self.add_log(LogEntry(source=LogSource.RIDE, text=text, reason=reason))

    def _ride_in(self, *allowed: RideStatus) -> Ride:
        if self.ride is None or self.ride.status not in allowed:
            raise RideError("This action is not available now.")
        return self.ride

    @classmethod
    def new(cls, session_id: UUID, passenger_place: Place, driver_location: Coordinates) -> Self:
        return cls(
            id=session_id,
            passenger_place=passenger_place,
            driver=Driver(location=driver_location),
        )


def calculate_fare_cents(route: Route) -> int:
    miles = route.distance_m / METERS_PER_MILE
    minutes = route.duration_s / 60
    return round(BASE_FARE_CENTS + miles * FARE_CENTS_PER_MILE + minutes * FARE_CENTS_PER_MINUTE)
