import pytest
from pydantic import ValidationError

from app.domain import Role
from app.messages import COMMANDS_BY_ROLE, AcceptRide


def test_driver_can_accept() -> None:
    command = COMMANDS_BY_ROLE[Role.DRIVER].validate_json('{"type": "accept_ride"}')
    assert isinstance(command, AcceptRide)


@pytest.mark.parametrize(
    ("role", "message"),
    [
        (Role.PASSENGER, '{"type": "accept_ride"}'),
        (Role.DRIVER, '{"type": "rate_ride", "stars": 5}'),
        (Role.PASSENGER, '{"type": "rate_ride", "stars": 6}'),
        (Role.PASSENGER, "not json"),
    ],
)
def test_invalid_commands_are_rejected(role: Role, message: str) -> None:
    with pytest.raises(ValidationError):
        COMMANDS_BY_ROLE[role].validate_json(message)
