from uuid import uuid4

import pytest

from app.domain import Place, Quote, Route, Session

HOME = Place(id="home", name="Home", address="Street 1", location=(0.0, 0.0))
WORK = Place(id="work", name="Work", address="Street 2", location=(0.02, 0.0))


def make_route(*path: tuple[float, float]) -> Route:
    return Route(path=list(path), distance_m=2000, duration_s=600, steps=[])


@pytest.fixture
def session() -> Session:
    return Session.new(uuid4(), HOME, driver_location=(-0.01, 0.0))


@pytest.fixture
def requested(session: Session) -> Session:
    session.request_ride(
        Quote(
            pickup=HOME,
            dropoff=WORK,
            trip_route=make_route(HOME.location, WORK.location),
            pickup_route=make_route((-0.01, 0.0), HOME.location),
            fare_cents=1500,
        )
    )
    return session
