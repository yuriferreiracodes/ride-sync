import pytest

from app.domain import (
    MAX_LOG_ENTRIES,
    LogEntry,
    LogSource,
    RideError,
    RideStatus,
    Role,
    Route,
    Session,
    calculate_fare_cents,
)
from tests.conftest import HOME, WORK, make_route


def test_full_ride(requested: Session) -> None:
    requested.accept(now=0)
    requested.arrive()
    assert requested.ride.status is RideStatus.AT_PICKUP

    requested.start_trip(now=100)
    requested.arrive()
    requested.complete_trip()
    requested.rate(5)

    assert requested.ride.status is RideStatus.COMPLETED
    assert requested.ride.rating == 5
    assert requested.passenger_place == WORK
    assert requested.driver.location == WORK.location
    assert (requested.driver.trips, requested.driver.earnings_cents) == (1, 1500)


def test_actions_out_of_order_are_rejected(requested: Session) -> None:
    for action in (lambda: requested.start_trip(0), requested.complete_trip, requested.arrive):
        with pytest.raises(RideError):
            action()


def test_only_one_active_ride(requested: Session) -> None:
    with pytest.raises(RideError):
        requested.request_ride(requested.ride)


def test_offline_driver_cannot_accept(requested: Session) -> None:
    requested.set_online(False)
    with pytest.raises(RideError):
        requested.accept(now=0)


def test_driver_cannot_go_offline_during_a_ride(requested: Session) -> None:
    requested.accept(now=0)
    with pytest.raises(RideError):
        requested.set_online(False)


def test_cancel_keeps_the_car_where_it_is(requested: Session) -> None:
    requested.accept(now=0)
    motion = requested.ride.motion_at(now=30, speed=10)
    requested.cancel(Role.PASSENGER, motion)

    assert requested.ride.cancelled_by is Role.PASSENGER
    assert requested.driver.location == pytest.approx((-0.005, 0.0))


def test_trip_in_progress_cannot_be_cancelled(requested: Session) -> None:
    requested.accept(now=0)
    requested.arrive()
    requested.start_trip(now=0)
    with pytest.raises(RideError):
        requested.cancel(Role.PASSENGER, None)


def test_motion_follows_time_and_stops_at_the_end(requested: Session) -> None:
    requested.accept(now=0)
    half = requested.ride.motion_at(now=30, speed=10)
    assert half.progress == pytest.approx(0.5)
    assert half.remaining_s == pytest.approx(300)
    assert half.heading == pytest.approx(90)
    assert requested.ride.motion_at(now=999, speed=10).progress == 1


def test_empty_route_arrives_at_once(requested: Session) -> None:
    requested.ride.pickup_route = Route(
        path=[HOME.location, HOME.location], distance_m=0, duration_s=0, steps=[]
    )
    requested.accept(now=0)
    assert requested.ride.motion_at(now=0, speed=10).progress == 1


def test_fare_uses_distance_and_time() -> None:
    assert calculate_fare_cents(make_route((0, 0), (1, 0))) == 749


def test_autopilot_works_only_when_there_is_something_to_do(requested: Session) -> None:
    assert not requested.needs_autopilot
    requested.driver.autopilot = True
    assert requested.needs_autopilot

    requested.accept(now=0)
    assert not requested.needs_autopilot
    requested.add_message(Role.PASSENGER, "Hello")
    assert requested.needs_autopilot
    requested.add_message(Role.DRIVER, "Hi")
    assert not requested.needs_autopilot


def test_chat_closes_with_the_ride(requested: Session) -> None:
    requested.cancel(Role.PASSENGER, None)
    with pytest.raises(RideError):
        requested.add_message(Role.PASSENGER, "Hello")


def test_arrivals_are_in_the_log(requested: Session) -> None:
    requested.accept(now=0)
    requested.arrive()
    requested.start_trip(now=0)
    requested.arrive()
    assert [(entry.source, entry.text, entry.ride_status) for entry in requested.log] == [
        (LogSource.RIDE, "Arrived at Home", RideStatus.AT_PICKUP),
        (LogSource.RIDE, "Arrived at Work", RideStatus.AT_DROPOFF),
    ]


def test_log_keeps_only_the_newest_entries(session: Session) -> None:
    for number in range(MAX_LOG_ENTRIES + 1):
        session.add_log(LogEntry(source=LogSource.RIDE, text=str(number)))
    assert len(session.log) == MAX_LOG_ENTRIES
    assert session.log[-1].text == str(MAX_LOG_ENTRIES)
