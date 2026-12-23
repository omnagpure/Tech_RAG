import asyncio
from unittest.mock import AsyncMock

import httpx
import pytest

from ingestion import quota


def limited(details, headers=None):
    response = httpx.Response(
        429,
        json={"error": {"details": details}},
        headers=headers,
        request=httpx.Request("POST", "https://example.org"),
    )
    return httpx.HTTPStatusError("quota", request=response.request, response=response)


def test_retry_same_batch(monkeypatch):
    wait = AsyncMock()
    monkeypatch.setattr(quota.asyncio, "sleep", wait)
    provider = AsyncMock()
    provider.embed.side_effect = [
        limited([{"retryDelay": "20.5s"}], {"Retry-After": "30"}),
        [[1]],
    ]
    assert asyncio.run(quota.embed_batch(provider, ["passage"])) == [[1]]
    wait.assert_awaited_once_with(31)
    assert provider.embed.await_args_list[0] == provider.embed.await_args_list[1]


@pytest.mark.parametrize(
    ("details", "retries"),
    [
        (
            [
                {"violations": [{"quotaId": "EmbedContentRequestsPerDayPerProject"}]},
                {"retryDelay": "5s"},
            ],
            0,
        ),
        ([{"retryDelay": "300s"}], 0),
        ([], 2),
    ],
)
def test_stop_after_limit(monkeypatch, details, retries):
    wait = AsyncMock()
    monkeypatch.setattr(quota.asyncio, "sleep", wait)
    provider = AsyncMock()
    provider.embed.side_effect = limited(details)
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(quota.embed_batch(provider, ["passage"]))
    assert wait.await_count == retries
    assert provider.embed.await_count == 1 + retries
