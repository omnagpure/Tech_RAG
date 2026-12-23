import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")
MODE = os.getenv("TECHLEARN_MODE", "local")
if MODE not in {"local", "cloud"}:
    raise ValueError("TECHLEARN_MODE must be local or cloud")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
COLLECTION = os.getenv("QDRANT_COLLECTION", "techlearn_v1")
ORIGINS = os.getenv(
    "ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
).split(",")
RATE = int(os.getenv("REQUESTS_PER_MINUTE", "10"))
