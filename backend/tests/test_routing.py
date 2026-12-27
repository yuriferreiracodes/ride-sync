import httpx
import pytest

from app.domain import RideError
from app.routing import OsrmRouter

OSRM_RESPONSE = {
    "routes": [
        {
            "distance": 300,
            "duration": 60,
            "geometry": {"coordinates": [[0, 0], [0.001, 0], [0.001, 0.002]]},
            "legs": [
                {
                    "steps": [
                        {"distance": 100, "name": "First St", "maneuver": {"type": "depart"}},
                        {
                            "distance": 200,
                            "name": "Second St",
                            "maneuver": {"type": "turn", "modifier": "left"},
                        },
                        {"distance": 0, "name": "", "maneuver": {"type": "arrive"}},
                    ]
                }
            ],
        }
    ]
}


def make_router(response: httpx.Response) -> OsrmRouter:
    transport = httpx.MockTransport(lambda _: response)
    return OsrmRouter(httpx.AsyncClient(transport=transport, base_url="http://osrm"))


async def test_route_has_steps_with_their_start() -> None:
    route = await make_router(httpx.Response(200, json=OSRM_RESPONSE)).route((0, 0), (1, 1))
    assert [(step.instruction, step.starts_at_m) for step in route.steps] == [
        ("Drive on First St", 0),
        ("Turn left onto Second St", 100),
        ("Arrive at your stop", 300),
    ]


async def test_osrm_failure_becomes_a_ride_error() -> None:
    with pytest.raises(RideError):
        await make_router(httpx.Response(503)).route((0, 0), (1, 1))
