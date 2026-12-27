import httpx

from app.domain import RideError, Route, RouteStep
from app.geo import Coordinates


class OsrmRouter:
    def __init__(self, client: httpx.AsyncClient) -> None:
        self._client = client

    async def route(self, start: Coordinates, end: Coordinates) -> Route:
        points = ";".join(f"{lng:.6f},{lat:.6f}" for lng, lat in (start, end))
        try:
            response = await self._client.get(
                f"/route/v1/driving/{points}",
                params={"overview": "full", "geometries": "geojson", "steps": "true"},
            )
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise RideError("Could not find a route. Please try again.") from error
        return _parse_route(response.json()["routes"][0])


def _parse_route(data: dict) -> Route:
    steps = []
    travelled = 0.0
    for step in data["legs"][0]["steps"]:
        maneuver = step["maneuver"]
        steps.append(
            RouteStep(
                instruction=_describe(maneuver, step["name"]),
                maneuver=maneuver.get("modifier", "straight"),
                starts_at_m=travelled,
            )
        )
        travelled += step["distance"]

    return Route(
        path=data["geometry"]["coordinates"],
        distance_m=data["distance"],
        duration_s=data["duration"],
        steps=steps,
    )


def _describe(maneuver: dict, street: str) -> str:
    modifier = maneuver.get("modifier", "straight")
    match maneuver["type"], modifier:
        case "arrive", _:
            return "Arrive at your stop"
        case "depart", _:
            return f"Drive on {street}" if street else "Start driving"
        case ("roundabout" | "rotary"), _:
            action = "Take the roundabout"
        case _, "straight":
            return f"Continue on {street}" if street else "Continue straight"
        case _, "uturn":
            action = "Make a U-turn"
        case ("fork" | "merge" | "on ramp" | "off ramp"), _:
            action = f"Keep {modifier.removeprefix('slight ').removeprefix('sharp ')}"
        case _:
            action = f"Turn {modifier}"
    return f"{action} onto {street}" if street else action
