"""The autopilot: a local LLM that plays the driver.

The model only picks one of the allowed actions and writes a message.
The ride rules in `domain.py` still decide what can happen.
"""

import asyncio
from enum import StrEnum
from time import perf_counter

import httpx
from pydantic import BaseModel, Field, ValidationError

from app.domain import DecisionDetails, LogEntry, LogSource, Motion, Ride, RideStatus, Role

PERSONA = """\
You are Marcus Reed, a friendly and calm driver in Miami.
You drive a white Toyota Camry with the plate RSX B47.
You chat with your passenger, Emily, in a ride app.

Rules for your message:
- Write one short and natural sentence, with at most 20 words.
- Answer what the passenger said. Never repeat their words back.
- Write only in the language you chose in the "language" field.
- Use only the facts you get. Never invent places, times, or prices.
- Your message must match your action."""

HISTORY_LENGTH = 8
MAX_MESSAGE_LENGTH = 200
LOAD_TIMEOUT_SECONDS = 180
# Ollama loads the model again when this value changes, so all calls must use the same one.
CONTEXT_TOKENS = 2048


class AgentError(Exception):
    """The model did not give a usable decision."""


class Action(StrEnum):
    ACCEPT = "accept_ride"
    DECLINE = "decline_ride"
    KEEP_DRIVING = "keep_driving"
    WAIT = "wait_for_passenger"
    START = "start_trip"
    COMPLETE = "complete_trip"


class Decision(BaseModel):
    action: Action
    message: str = Field(min_length=1)
    details: DecisionDetails | None = None
    fallback_reason: str = ""


class DriverAgent:
    def __init__(self, client: httpx.AsyncClient, model: str) -> None:
        self._client = client
        self._model = model
        self._loading: asyncio.Task[None] | None = None

    async def warm_up(self) -> None:
        """Wait until the model is in memory. The first load can take a minute.

        Ollama stops the load when the caller leaves, so all callers share one task
        that continues when a caller is cancelled.
        """
        if self._loading is None or self._loading.done():
            self._loading = asyncio.create_task(self._load())
        await asyncio.shield(self._loading)

    async def _load(self) -> None:
        await self._post("/api/generate", {}, timeout=LOAD_TIMEOUT_SECONDS)

    async def decide(self, ride: Ride, motion: Motion | None) -> Decision:
        actions = allowed_actions(ride)
        started_at = perf_counter()
        data = await self._post(
            "/api/chat",
            {
                "messages": [
                    {"role": "system", "content": PERSONA},
                    {"role": "user", "content": _describe(ride, motion)},
                ],
                "format": _response_schema(actions, _allowed_languages(ride)),
                "options": {"temperature": 0.4, "num_predict": 150},
            },
        )
        seconds = perf_counter() - started_at
        try:
            decision = Decision.model_validate_json(data["message"]["content"])
        except (KeyError, ValidationError) as error:
            raise AgentError("The model gave an invalid answer.") from error
        if decision.action not in actions:
            raise AgentError(f"The model chose {decision.action}, which is not allowed.")

        decision.message = decision.message[:MAX_MESSAGE_LENGTH]
        if _is_repeated(decision.message, ride):
            return fallback_decision(ride, "The model repeated an old message.")

        decision.details = DecisionDetails(
            options=actions,
            seconds=seconds,
            tokens_read=data.get("prompt_eval_count", 0),
            tokens_written=data.get("eval_count", 0),
        )
        return decision

    async def _post(self, path: str, body: dict, **request_options: float) -> dict:
        payload = {
            "model": self._model,
            "stream": False,
            "keep_alive": "30m",
            **body,
            "options": {"num_ctx": CONTEXT_TOKENS, **body.get("options", {})},
        }
        try:
            response = await self._client.post(path, json=payload, **request_options)
            response.raise_for_status()
            return response.json()
        except (httpx.HTTPError, ValueError) as error:
            raise AgentError("The model is not available.") from error


def allowed_actions(ride: Ride) -> list[Action]:
    """List what the driver can do now. The first action is the safe default."""
    match ride.status:
        case RideStatus.REQUESTED:
            return [Action.ACCEPT, Action.DECLINE]
        case RideStatus.AT_PICKUP if ride.waits_for_reply:
            return [Action.START, Action.WAIT]
        case RideStatus.AT_PICKUP:
            return [Action.START]
        case RideStatus.AT_DROPOFF:
            return [Action.COMPLETE]
        case _:
            return [Action.KEEP_DRIVING]


def fallback_decision(ride: Ride, reason: str) -> Decision:
    """Keep the ride moving without the model."""
    actions = allowed_actions(ride)
    action = actions[0]
    messages = {
        Action.ACCEPT: "Hi! I accepted your ride.",
        Action.KEEP_DRIVING: "I'm driving now. See you soon!",
        Action.START: "Let's go!",
        Action.COMPLETE: "We're here. Have a nice day!",
    }
    return Decision(
        action=action,
        message=messages[action],
        details=DecisionDetails(options=actions),
        fallback_reason=reason,
    )


def describe_decision(decision: Decision, ride: Ride) -> LogEntry:
    """Explain a decision with facts. The model does not tell us why it chose an action."""
    outcome = None
    match decision.action:
        case Action.ACCEPT | Action.DECLINE:
            outcome = "accepted" if decision.action is Action.ACCEPT else "declined"
            text = f"{outcome.capitalize()} the ride"
            reason = (
                f"The pickup is {_minutes(ride.pickup_route.duration_s)} min away and "
                f"the trip takes {_minutes(ride.trip_route.duration_s)} min."
            )
        case Action.KEEP_DRIVING:
            text, reason = "Replied to the passenger", "The car is still on its way."
        case Action.WAIT:
            text, reason = "Waiting for the passenger", "The passenger sent a message at the pickup."
        case Action.START:
            text, reason = "Started the trip", "The car was at the pickup."
        case Action.COMPLETE:
            text, reason = "Completed the trip", "The car was at the destination."

    if decision.fallback_reason:
        reason = f"{decision.fallback_reason} A basic rule made this choice."
    return LogEntry(
        source=LogSource.AI,
        text=text,
        reason=reason,
        outcome=outcome,
        command=decision.action,
        decision=decision.details,
    )


def _is_repeated(text: str, ride: Ride) -> bool:
    """Find old news. The same answer is fine when the passenger asks again."""
    return not ride.waits_for_reply and any(
        message.sender is Role.DRIVER and message.text == text for message in ride.messages
    )


def _allowed_languages(ride: Ride) -> list[str]:
    """Use English until the passenger writes something."""
    passenger_wrote = any(message.sender is Role.PASSENGER for message in ride.messages)
    return ["English", "Spanish", "Portuguese"] if passenger_wrote else ["English"]


def _response_schema(actions: list[Action], languages: list[str]) -> dict:
    return {
        "type": "object",
        "properties": {
            # The model picks the language first, so the message follows it.
            "language": {"type": "string", "enum": languages},
            "action": {"type": "string", "enum": actions},
            "message": {"type": "string"},
        },
        "required": ["language", "action", "message"],
    }


def _describe(ride: Ride, motion: Motion | None) -> str:
    history = "\n".join(
        f"{'Emily' if message.sender is Role.PASSENGER else 'You'}: {message.text}"
        for message in ride.messages[-HISTORY_LENGTH:]
    )
    if ride.waits_for_reply:
        task = "Answer the last message from Emily, in the same language she used."
    elif ride.status is RideStatus.REQUESTED:
        task = (
            "Accept or decline the ride. If you accept, tell Emily you are on your way to pick "
            f"her up at {ride.pickup.name}. "
            "If you decline, say sorry and that you cannot take this ride because it is too short."
        )
    elif ride.status is RideStatus.AT_PICKUP:
        task = (
            f"Welcome Emily to the car and say that the trip to {ride.dropoff.name} starts now. "
            "Use the language of the chat."
        )
    elif ride.status is RideStatus.AT_DROPOFF:
        task = (
            f"The trip is over and you are at {ride.dropoff.name}. Say that you arrived, thank "
            "Emily, and say goodbye. Use the language of the chat."
        )
    else:
        task = "Tell Emily what you are doing now. Use the language of the chat, or English."

    return f"""\
Situation: {_describe_situation(ride, motion)}
Trip: from {ride.pickup.name} to {ride.dropoff.name}. Fare: ${ride.fare_cents / 100:.2f}.

Chat:
{history or "(no messages yet)"}

{task} Then answer in JSON."""


def _describe_situation(ride: Ride, motion: Motion | None) -> str:
    minutes_left = _minutes(motion.remaining_s) if motion else 0
    match ride.status:
        case RideStatus.REQUESTED:
            pickup, trip = ride.pickup_route, ride.trip_route
            opinion = (
                "The drive to the pickup is longer than the trip, so this is a bad deal and you "
                "usually decline it politely"
                if pickup.distance_m > trip.distance_m
                else "This is a good deal and you accept it"
            )
            return (
                f"new ride request. The pickup is {_minutes(pickup.duration_s)} min away. "
                f"The trip takes {_minutes(trip.duration_s)} min. {opinion}."
            )
        case RideStatus.TO_PICKUP:
            return f"you are driving to the pickup. You arrive in {minutes_left} min."
        case RideStatus.AT_PICKUP:
            return (
                "you are parked at the pickup. Start the trip when Emily is ready. "
                "Wait only if she asks you to wait."
                if ride.waits_for_reply
                else "Emily is in the car and you start the trip now."
            )
        case RideStatus.IN_PROGRESS:
            return f"Emily is in the car. You arrive at the destination in {minutes_left} min."
        case _:
            return "you arrived at the destination. Say goodbye to Emily."


def _minutes(seconds: float) -> int:
    return max(1, round(seconds / 60))
