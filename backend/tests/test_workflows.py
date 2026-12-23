"""Exercise FastAPI, retrieval and generation without external requests."""

import asyncio
import json

import httpx
import pytest

from app import main
from app.providers import DIMENSIONS, Cloud
from app.rag import local_search


@pytest.fixture
def run_cloud(monkeypatch):
    monkeypatch.setattr(main, "MODE", "cloud")
    monkeypatch.setenv("QDRANT_URL", "https://vector.test")
    monkeypatch.setenv("QDRANT_API_KEY", "test")
    monkeypatch.setenv("GEMINI_API_KEY", "test")

    async def run(handler, scenario):
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as mock:
            monkeypatch.setattr(main, "Cloud", lambda _: Cloud(mock))
            async with (
                main.lifespan(main.app),
                httpx.AsyncClient(
                    transport=httpx.ASGITransport(app=main.app), base_url="http://test"
                ) as client,
            ):
                await scenario(client)

    return lambda handler, scenario: asyncio.run(run(handler, scenario))


def test_all_cloud_routes_with_simulated_providers(run_cloud):
    row = local_search("python", "Generators and yield")[0]
    queries = []
    requests = []
    replies = iter(
        [
            "A generator yields values [1].",
            "It resumes where it paused [1].",
            "How does next() resume a generator? [1]",
            "The answer misses suspension [1].",
            "Write a generator for one value [1].\nHINT: Use yield.",
            "Reference [1]\n```python\ndef gen():\n    yield 1\n```",
        ]
    )

    def provider(request):
        data = json.loads(request.content)
        if request.url.path.endswith(":batchEmbedContents"):
            queries.append(data["requests"][0]["content"]["parts"][0]["text"])
            return httpx.Response(
                200, json={"embeddings": [{"values": [1] * DIMENSIONS}]}
            )
        if request.url.host == "vector.test":
            assert data["filter"]["must"][0]["match"]["value"] == "python"
            point = {"id": row["chunk_id"], "payload": row}
            return httpx.Response(200, json={"result": {"points": [point]}})
        assert request.url.path.endswith(":streamGenerateContent")
        content = json.loads(data["contents"][0]["parts"][0]["text"])
        assert content["evidence"][0]["passage"] == row["text"]
        requests.append(content["request"])
        reply = next(replies)
        start, end = reply.split("[", 1)
        events = []
        for part in [start + "[", end]:
            candidate = {"content": {"parts": [{"text": part}]}}
            if part == end:
                candidate["finishReason"] = "STOP"
            events.append("data: " + json.dumps({"candidates": [candidate]}) + "\n\n")
        return httpx.Response(200, text="".join(events))

    async def scenario(client):
        assert (await client.get("/health")).json()["mode"] == "cloud"

        async def ask(path, **fields):
            response = await client.post(
                "/api/" + path, json={"technology": "python", **fields}
            )
            assert response.status_code == 200
            events = [
                json.loads(line[6:]) for line in response.text.splitlines() if line
            ]
            assert events[-1] == {"done": True}
            assert events[-2]["sources"][0]["url"] == row["url"]
            return "".join(event["text"] for event in events[:-2])

        q = "What is a generator?"
        first = await ask("ask", question=q)
        history = [{"question": q, "answer": first}]
        await ask("ask", question="How does it resume?", history=history)
        assert q in queries[-1] and requests[-1]["history"] == history
        activity = {"difficulty": "Intermediate", "topic": "Generators and yield"}
        for mode in ("interview", "practice"):
            task = await ask(mode, **activity)
            question = task.split("\nHINT:")[0]
            submission = "    yield 42\n" if mode == "practice" else "Calls next"
            feedback = await ask(
                mode + "/review", **activity, question=question, submission=submission
            )
            assert question in queries[-1] and submission not in queries[-1]
            assert requests[-1]["submission"] == submission
            assert "[1]" in feedback
        assert len(requests) == len(queries) == 6

    run_cloud(provider, scenario)


@pytest.mark.parametrize("quota", [True, False])
def test_provider_failure_then_retry(run_cloud, quota):
    def provider(request):
        if quota:
            return httpx.Response(429)
        raise httpx.ConnectError("private endpoint")

    async def scenario(client):
        for _ in range(2):
            response = await client.post(
                "/api/ask", json={"technology": "git", "question": "How to rebase?"}
            )
            event = json.loads(response.text[6:])
            assert ("quota" if quota else "Cannot reach") in event["error"]
            assert "private" not in event["error"]
            assert not main.app.state.cache

    run_cloud(provider, scenario)
