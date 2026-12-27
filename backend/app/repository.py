import json
from uuid import UUID

import asyncpg

from app.domain import Place, Ride
from app.geo import Coordinates

PLACE_COLUMNS = """
    id, name, address,
    ST_X(location::geometry) AS lng, ST_Y(location::geometry) AS lat
"""


class Repository:
    def __init__(self, pool: asyncpg.Pool) -> None:
        self._pool = pool

    async def find_place(self, place_id: str) -> Place | None:
        row = await self._pool.fetchrow(
            f"SELECT {PLACE_COLUMNS} FROM places WHERE id = $1", place_id
        )
        return _to_place(row) if row else None

    async def list_destinations(self, origin: Place) -> list[Place]:
        """List every other place, nearest first."""
        rows = await self._pool.fetch(
            f"""
            SELECT {PLACE_COLUMNS} FROM places
            WHERE id <> $1
            ORDER BY location <-> ST_MakePoint($2, $3)::geography
            """,
            origin.id,
            *origin.location,
        )
        return [_to_place(row) for row in rows]

    async def save_ride(self, session_id: UUID, ride: Ride) -> None:
        await self._pool.execute(
            """
            INSERT INTO rides
                (id, session_id, status, pickup_id, dropoff_id, route, fare_cents, rating)
            VALUES ($1, $2, $3, $4, $5, ST_GeomFromGeoJSON($6)::geography, $7, $8)
            ON CONFLICT (id) DO UPDATE
            SET status = EXCLUDED.status, rating = EXCLUDED.rating, updated_at = now()
            """,
            ride.id,
            session_id,
            ride.status,
            ride.pickup.id,
            ride.dropoff.id,
            _to_line_string(ride.trip_route.path),
            ride.fare_cents,
            ride.rating,
        )


def _to_place(row: asyncpg.Record) -> Place:
    return Place(
        id=row["id"],
        name=row["name"],
        address=row["address"],
        location=(row["lng"], row["lat"]),
    )


def _to_line_string(path: list[Coordinates]) -> str:
    return json.dumps({"type": "LineString", "coordinates": path})
