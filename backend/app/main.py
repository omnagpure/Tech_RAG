import asyncio
import json
import time
from collections import OrderedDict
from contextlib import asynccontextmanager
from hashlib import sha256

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

from .catalog import SOURCES, TECHNOLOGIES
from .config import MODE, ORIGINS, RATE
from .providers import Cloud
from .rag import answer
from .schemas import Activity, Ask, Review

MAX_BYTES = 24000


@asynccontextmanager
async def lifespan(app):
    async with httpx.AsyncClient(timeout=httpx.Timeout(25, connect=6)) as client:
        app.state.cloud = Cloud(client) if MODE == "cloud" else None
        app.state.cache = OrderedDict()
        app.state.limits = OrderedDict()
        yield


app = FastAPI(title="TechLearn AI", lifespan=lifespan)


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method == "POST":
        now = time.monotonic()
        limits = request.app.state.limits
        key = request.client.host if request.client else "unknown"
        start, count = limits.pop(key, (now, 0))
        if now - start >= 60:
            start, count = now, 0
        limits[key] = start, count + 1
        if len(limits) > 4096:
            limits.popitem(last=False)
        if count >= RATE:
            return JSONResponse(
                {"detail": "Request limit reached. Try again in a minute."},
                429,
                headers={"Retry-After": str(int(60 - now + start) + 1)},
            )
        size = request.headers.get("content-length", "0")
        if not size.isdecimal() or len(size) > 8 or int(size) > MAX_BYTES:
            return JSONResponse({"detail": "Request too large."}, 413)
        body = bytearray()
        async for piece in request.stream():
            if len(body) + len(piece) > MAX_BYTES:
                return JSONResponse({"detail": "Request too large."}, 413)
            body.extend(piece)
        # Replay the bounded body to FastAPI after checking chunked requests too.
        request._body = bytes(body)
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in ORIGINS],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
async def health():
    return {"status": "ok", "mode": MODE}


@app.get("/api/technologies")
async def technologies():
    return {
        "mode": MODE,
        "technologies": [
            {
                "id": key,
                "name": name,
                "topics": [s["title"] for s in SOURCES if s["technology"] == key],
            }
            for key, name in TECHNOLOGIES.items()
        ],
    }


def frame(event):
    return "data: " + json.dumps(event, ensure_ascii=False) + "\n\n"


def stream(request, action, model):
    state = request.app.state
    data = model.model_dump()
    cacheable = action == "ask" and not data["history"]
    key = sha256(model.model_dump_json().encode()).digest()

    async def events():
        cached = state.cache.get(key) if cacheable else None
        if cached and cached[0] > time.monotonic():
            state.cache.move_to_end(key)
            for item in cached[1]:
                yield item
            return
        items = []
        try:
            async with asyncio.timeout(50):
                async for event in answer(state.cloud, action, data):
                    items.append(frame(event))
                    yield items[-1]
            items.append(frame({"done": True}))
            if cacheable:
                state.cache[key] = time.monotonic() + 300, items
                if len(state.cache) > 128:
                    state.cache.popitem(last=False)
            yield items[-1]
        except httpx.HTTPStatusError as exc:
            message = (
                "Provider quota reached. Try later."
                if exc.response.status_code == 429
                else "AI service unavailable. Please retry."
            )
            yield frame({"error": message})
        except (TimeoutError, httpx.TimeoutException):
            yield frame({"error": "The request timed out. Please retry."})
        except httpx.RequestError:
            yield frame(
                {
                    "error": "Cannot reach Gemini or Qdrant. Check the server connection and retry."
                }
            )
        except (httpx.HTTPError, ValueError, KeyError, TypeError, IndexError):
            yield frame({"error": "Unable to verify a complete answer. Please retry."})

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@app.post("/api/ask")
async def ask(request: Request, data: Ask):
    return stream(request, "ask", data)


@app.post("/api/interview")
async def interview(request: Request, data: Activity):
    return stream(request, "interview", data)


@app.post("/api/interview/review")
async def interview_review(request: Request, data: Review):
    return stream(request, "interview/review", data)


@app.post("/api/practice")
async def practice(request: Request, data: Activity):
    return stream(request, "practice", data)


@app.post("/api/practice/review")
async def practice_review(request: Request, data: Review):
    return stream(request, "practice/review", data)
