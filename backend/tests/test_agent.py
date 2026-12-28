import asyncio
import json

import httpx
import pytest

from app.agent import (
    Action,
    AgentError,
    DriverAgent,
    allowed_actions,
    describe_decision,
    fallback_decision,
)
from app.domain import Role, Session


def make_agent(response: httpx.Response) -> DriverAgent:
    transport = httpx.MockTransport(lambda _: response)
    return DriverAgent(httpx.AsyncClient(transport=transport, base_url="http://ollama"), "model")


def answer(**content: str) -> httpx.Response:
    return httpx.Response(200, json={"message": {"content": json.dumps(content)}})


async def test_agent_returns_the_model_decision(requested: Session) -> None:
    agent = make_agent(answer(language="English", action="decline_ride", message="Sorry!"))
    decision = await agent.decide(requested.ride, None)
    assert (decision.action, decision.message) == (Action.DECLINE, "Sorry!")


async def test_decision_is_described_with_facts(requested: Session) -> None:
    content = json.dumps({"action": "accept_ride", "message": "On my way!"})
    response = httpx.Response(
        200,
        json={"message": {"content": content}, "prompt_eval_count": 300, "eval_count": 40},
    )
    decision = await make_agent(response).decide(requested.ride, None)
    entry = describe_decision(decision, requested.ride)

    assert (entry.text, entry.outcome) == ("Accepted the ride", "accepted")
    assert entry.reason == "The pickup is 10 min away and the trip takes 10 min."
    assert entry.decision.options == ["accept_ride", "decline_ride"]
    assert (entry.decision.tokens_read, entry.decision.tokens_written) == (300, 40)


def test_fallback_is_described_with_its_reason(requested: Session) -> None:
    decision = fallback_decision(requested.ride, "The model is not available.")
    entry = describe_decision(decision, requested.ride)
    assert entry.reason == "The model is not available. A basic rule made this choice."
    assert entry.decision.seconds is None


@pytest.mark.parametrize(
    "response",
    [
        answer(action="complete_trip", message="Not allowed now"),
        answer(action="fly", message="Unknown action"),
        answer(action="accept_ride", message=""),
        httpx.Response(200, json={}),
        httpx.Response(500),
    ],
)
async def test_bad_answers_are_rejected(requested: Session, response: httpx.Response) -> None:
    with pytest.raises(AgentError):
        await make_agent(response).decide(requested.ride, None)


async def test_driver_does_not_repeat_a_message(requested: Session) -> None:
    requested.add_message(Role.DRIVER, "On my way!")
    requested.accept(now=0)
    requested.arrive()
    agent = make_agent(answer(action="start_trip", message="On my way!"))
    decision = await agent.decide(requested.ride, None)
    assert decision == fallback_decision(requested.ride, "The model repeated an old message.")


async def test_driver_can_repeat_an_answer(requested: Session) -> None:
    requested.accept(now=0)
    requested.add_message(Role.DRIVER, "Two minutes!")
    requested.add_message(Role.PASSENGER, "How long?")
    agent = make_agent(answer(action="keep_driving", message="Two minutes!"))
    decision = await agent.decide(requested.ride, None)
    assert decision.message == "Two minutes!"


def test_driver_waits_only_when_the_passenger_wrote(requested: Session) -> None:
    requested.accept(now=0)
    requested.arrive()
    assert allowed_actions(requested.ride) == [Action.START]

    requested.add_message(Role.PASSENGER, "Wait for me, please")
    assert allowed_actions(requested.ride) == [Action.START, Action.WAIT]


def test_fallback_can_finish_a_ride(requested: Session) -> None:
    assert fallback_decision(requested.ride, "Reason.").action is Action.ACCEPT
    requested.accept(now=0)
    assert fallback_decision(requested.ride, "Reason.").action is Action.KEEP_DRIVING
    requested.arrive()
    assert fallback_decision(requested.ride, "Reason.").action is Action.START
    requested.start_trip(now=0)
    requested.arrive()
    assert fallback_decision(requested.ride, "Reason.").action is Action.COMPLETE


async def test_model_load_continues_when_a_caller_is_cancelled() -> None:
    loads = 0
    release = asyncio.Event()

    async def load(_: httpx.Request) -> httpx.Response:
        nonlocal loads
        loads += 1
        await release.wait()
        return httpx.Response(200, json={})

    client = httpx.AsyncClient(transport=httpx.MockTransport(load), base_url="http://ollama")
    agent = DriverAgent(client, "model")
    first = asyncio.create_task(agent.warm_up())
    await asyncio.sleep(0.01)
    first.cancel()
    second = asyncio.create_task(agent.warm_up())
    await asyncio.sleep(0.01)
    release.set()
    await second
    assert loads == 1
