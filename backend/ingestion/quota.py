"""Pacing for offline ingestion only. Interactive requests should fail fast."""

import asyncio
import math
import re

import httpx

BATCH_PAUSE = 15  # seconds between new batches, independent of provider limits
MAX_RETRIES = 2
MAX_WAIT = 120


def quota_info(response):
    """Return a safe description and the minimum wait. Never log response bodies."""
    try:
        error = response.json()["error"]
        details = error.get("details", [])
    except (ValueError, KeyError, TypeError, AttributeError):
        error, details = {}, []

    hints = [response.headers.get("Retry-After", "")]
    labels = [str(error.get("message", ""))]
    for detail in details or []:
        if not isinstance(detail, dict):
            continue
        hints.append(str(detail.get("retryDelay", "")))
        for violation in detail.get("violations") or []:
            if isinstance(violation, dict):
                labels.extend(
                    str(violation.get(k, "")) for k in ("quotaId", "quotaMetric")
                )

    label = re.sub("[^a-z]", "", " ".join(labels).lower())
    if "perday" in label or "daily" in label:
        return "daily quota", None
    if re.search(r"limit:\s*0\b", str(error.get("message", ""))):
        return "zero quota", None
    kind = "per-minute limit" if "perminute" in label else "rate limit"
    delays = [
        float(s.rstrip("s")) for s in hints if re.fullmatch(r"\d+(?:\.\d+)?s?", s)
    ]
    delay = max(delays, default=0)
    if delay >= MAX_WAIT:
        return "long cooldown", None
    return kind, max(BATCH_PAUSE, math.ceil(delay) + 1) if delay else 65


async def embed_batch(cloud, texts):
    for attempt in range(MAX_RETRIES + 1):
        try:
            return await cloud.embed(texts)
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code != 429:
                raise
            kind, delay = quota_info(exc.response)
            if delay is None or attempt == MAX_RETRIES:
                print(
                    f"Gemini {kind}. Progress saved. Check AI Studio before resuming."
                )
                raise
            wait = min(MAX_WAIT, delay * (2**attempt))
            print(f"Gemini {kind}. Retrying this batch in {wait}s.", flush=True)
            await asyncio.sleep(wait)
