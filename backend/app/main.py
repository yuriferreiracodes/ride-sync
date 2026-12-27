import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated
from uuid import UUID

import asyncpg
import httpx
from fastapi import Depends, FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.requests import HTTPConnection
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from redis.asyncio import Redis
from redis.asyncio.client import PubSub

from app.agent import DriverAgent
from app.config import settings
from app.domain import Place, Quote, RideError, Role
from app.messages import COMMANDS_BY_ROLE, ErrorEvent, SessionEvent
from app.repository import Repository
from app.routing import OsrmRouter
from app.service import RideService
from app.store import SessionStore


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with (
        asyncpg.create_pool(settings.database_url) as pool,
        Redis.from_url(settings.redis_url, decode_responses=True) as redis,
        httpx.AsyncClient(base_url=settings.osrm_url, timeout=8) as osrm,
        httpx.AsyncClient(
            base_url=settings.ollama_url, timeout=settings.ollama_timeout_seconds
        ) as ollama,
    ):
        app.state.repository = Repository(pool)
        app.state.store = SessionStore(redis, settings.session_ttl_seconds)
        app.state.service = RideService(
            app.state.store,
            app.state.repository,
            OsrmRouter(osrm),
            DriverAgent(ollama, settings.ollama_model),
            settings,
        )
        yield
        await app.state.service.close()


app = FastAPI(title="RideSync", lifespan=lifespan)


def get_service(connection: HTTPConnection) -> RideService:
    return connection.app.state.service


def get_repository(connection: HTTPConnection) -> Repository:
    return connection.app.state.repository


def get_store(connection: HTTPConnection) -> SessionStore:
    return connection.app.state.store


ServiceDep = Annotated[RideService, Depends(get_service)]
RepositoryDep = Annotated[Repository, Depends(get_repository)]
StoreDep = Annotated[SessionStore, Depends(get_store)]


@app.exception_handler(RideError)
async def handle_ride_error(_: Request, error: RideError) -> JSONResponse:
    return JSONResponse({"message": str(error)}, status_code=409)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/sessions/{session_id}/destinations")
async def list_destinations(
    session_id: UUID, service: ServiceDep, repository: RepositoryDep
) -> list[Place]:
    session = await service.open_session(session_id)
    return await repository.list_destinations(session.passenger_place)


@app.get("/api/sessions/{session_id}/quote")
async def get_quote(session_id: UUID, place_id: str, service: ServiceDep) -> Quote:
    session = await service.open_session(session_id)
    return await service.quote(session, place_id)


@app.websocket("/ws/{session_id}/{role}")
async def connect(
    websocket: WebSocket, session_id: UUID, role: Role, service: ServiceDep, store: StoreDep
) -> None:
    await websocket.accept()
    async with store.subscribe(session_id) as events:
        session = await service.open_session(session_id)
        await websocket.send_text(SessionEvent(session=session).model_dump_json())
        forwarding = asyncio.create_task(_forward_events(websocket, events))
        try:
            await _receive_commands(websocket, session_id, role, service)
        except WebSocketDisconnect:
            pass
        finally:
            forwarding.cancel()
            await asyncio.gather(forwarding, return_exceptions=True)


async def _forward_events(websocket: WebSocket, events: PubSub) -> None:
    async for event in events.listen():
        if event["type"] == "message":
            await websocket.send_text(event["data"])


async def _receive_commands(
    websocket: WebSocket, session_id: UUID, role: Role, service: RideService
) -> None:
    async for text in websocket.iter_text():
        try:
            command = COMMANDS_BY_ROLE[role].validate_json(text)
            await service.handle(session_id, role, command)
        except ValidationError:
            await _send_error(websocket, "This action is not valid.")
        except RideError as error:
            await _send_error(websocket, str(error))


async def _send_error(websocket: WebSocket, message: str) -> None:
    await websocket.send_text(ErrorEvent(message=message).model_dump_json())
