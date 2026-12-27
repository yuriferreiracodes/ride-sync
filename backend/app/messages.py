"""WebSocket contract: commands from the apps and events from the server."""

from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, TypeAdapter

from app.domain import Motion, Role, Session


class RequestRide(BaseModel):
    type: Literal["request_ride"]
    place_id: str


class RateRide(BaseModel):
    type: Literal["rate_ride"]
    stars: int = Field(ge=1, le=5)


class SetOnline(BaseModel):
    type: Literal["set_online"]
    online: bool


class SetAutopilot(BaseModel):
    type: Literal["set_autopilot"]
    enabled: bool


class SendMessage(BaseModel):
    type: Literal["send_message"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class AcceptRide(BaseModel):
    type: Literal["accept_ride"]


class StartTrip(BaseModel):
    type: Literal["start_trip"]


class CompleteTrip(BaseModel):
    type: Literal["complete_trip"]


class CancelRide(BaseModel):
    type: Literal["cancel_ride"]


type PassengerCommand = RequestRide | RateRide | CancelRide | SendMessage
type DriverCommand = (
    SetOnline | SetAutopilot | AcceptRide | StartTrip | CompleteTrip | CancelRide | SendMessage
)
type Command = PassengerCommand | DriverCommand

COMMANDS_BY_ROLE: dict[Role, TypeAdapter[Command]] = {
    Role.PASSENGER: TypeAdapter(Annotated[PassengerCommand, Field(discriminator="type")]),
    Role.DRIVER: TypeAdapter(Annotated[DriverCommand, Field(discriminator="type")]),
}


class SessionEvent(BaseModel):
    type: Literal["session"] = "session"
    session: Session


class MotionEvent(BaseModel):
    type: Literal["motion"] = "motion"
    motion: Motion


class AutopilotEvent(BaseModel):
    type: Literal["autopilot"] = "autopilot"
    state: Literal["loading", "ready", "thinking", "model_unavailable"]


class ErrorEvent(BaseModel):
    type: Literal["error"] = "error"
    message: str
