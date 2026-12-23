import asyncio
import json

import httpx
import pytest

from app import main


@pytest.fixture
def run(monkeypatch):
    monkeypatch.setattr(main, "MODE", "local")

    async def scenario(test):
        async with (
            main.lifespan(main.app),
            httpx.AsyncClient(
                transport=httpx.ASGITransport(app=main.app), base_url="http://test"
            ) as client,
        ):
            await test(client)

    return lambda test: asyncio.run(scenario(test))


def messages(response):
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    return [json.loads(line[6:]) for line in response.text.splitlines() if line]


def test_discovery_and_validation(run):
    async def check(client):
        assert (await client.get("/health")).json()["status"] == "ok"
        assert len((await client.get("/api/technologies")).json()["technologies"]) == 4
        assert (
            await client.post("/api/ask", json={"technology": "java", "question": " "})
        ).status_code == 422
        assert (await client.post("/api/ask", content="x" * 24001)).status_code == 413
        response = await client.options(
            "/api/ask",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
            },
        )
        assert response.status_code == 200

    run(check)


@pytest.mark.parametrize("path", ["interview", "practice"])
def test_activity(run, path):
    async def check(client):
        data = {"technology": "python", "topic": "Generators", "difficulty": "Advanced"}
        url = "/api/" + path
        task = messages(await client.post(url, json=data))
        assert task[1]["sources"] and task[-1]["done"]
        assert ("HINT:" in task[0]["text"]) == (path == "practice")
        review = messages(
            await client.post(
                url + "/review",
                json={
                    **data,
                    "question": task[0]["text"],
                    "submission": "raise Exception()",
                },
            )
        )
        assert "Self-review" in review[0]["text"] and review[-1]["done"]

    run(check)


def test_cache_and_limits(run, monkeypatch):
    monkeypatch.setattr(main, "RATE", 2)

    async def check(client):
        data = {"technology": "git", "question": "What is rebase?"}
        first = messages(await client.post("/api/ask", json=data))
        assert len(main.app.state.cache) == 1 and first[-1]["done"]
        monkeypatch.setattr(main, "answer", None)
        assert first == messages(await client.post("/api/ask", json=data))
        assert (await client.post("/api/ask", json=data)).status_code == 429

    run(check)
