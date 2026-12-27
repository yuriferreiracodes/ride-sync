"""Small geometry helpers. Coordinates use the GeoJSON order: (longitude, latitude)."""

from itertools import pairwise
from math import asin, atan2, cos, degrees, radians, sin, sqrt

type Coordinates = tuple[float, float]

EARTH_RADIUS_M = 6_371_000


def distance_m(start: Coordinates, end: Coordinates) -> float:
    lng1, lat1, lng2, lat2 = map(radians, (*start, *end))
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return 2 * EARTH_RADIUS_M * asin(sqrt(h))


def bearing(start: Coordinates, end: Coordinates) -> float:
    lng1, lat1, lng2, lat2 = map(radians, (*start, *end))
    delta = lng2 - lng1
    y = sin(delta) * cos(lat2)
    x = cos(lat1) * sin(lat2) - sin(lat1) * cos(lat2) * cos(delta)
    return degrees(atan2(y, x)) % 360


def locate_along(path: list[Coordinates], progress: float) -> tuple[Coordinates, float]:
    """Return the position and heading at `progress` (0 to 1) of a path."""
    segments = [(a, b, distance_m(a, b)) for a, b in pairwise(path) if a != b]
    if not segments:
        return path[-1], 0.0

    remaining = progress * sum(length for *_, length in segments)
    for start, end, length in segments:
        if remaining <= length:
            ratio = remaining / length
            point = (
                start[0] + (end[0] - start[0]) * ratio,
                start[1] + (end[1] - start[1]) * ratio,
            )
            return point, bearing(start, end)
        remaining -= length

    start, end, _ = segments[-1]
    return end, bearing(start, end)
