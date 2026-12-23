from fastapi import FastAPI

from .config import MODE

app = FastAPI(title="TechLearn AI")


@app.get("/health")
async def health():
    return {"status": "ok", "mode": MODE}
