"""Start the React build and FastAPI together on the loopback interface."""

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

import uvicorn
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"


def build():
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm or not (FRONTEND / "node_modules").is_dir():
        raise SystemExit("Install Node.js and run npm ci in frontend first.")
    # Keep API calls on this server, even if Vite has a deployment URL.
    subprocess.run(
        [npm, "run", "build"],
        cwd=FRONTEND,
        env={**os.environ, "VITE_API_URL": ""},
        check=True,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cloud", action="store_true", help="Use Gemini and Qdrant")
    parser.add_argument("--port", type=int, default=8001)
    args = parser.parse_args()
    # Build before loading the backend's private environment file.
    build()
    os.environ["TECHLEARN_MODE"] = "cloud" if args.cloud else "local"
    sys.path.insert(0, str(ROOT / "backend"))
    from app.main import app

    if args.cloud:
        required = ("GEMINI_API_KEY", "QDRANT_URL", "QDRANT_API_KEY")
        missing = [key for key in required if not os.getenv(key, "").strip()]
        if missing:
            raise SystemExit("Missing in root .env: " + ", ".join(missing))
    # API routes take priority. Only the production build is public.
    app.mount("/", StaticFiles(directory=FRONTEND / "dist", html=True))
    uvicorn.run(app, host="127.0.0.1", port=args.port, proxy_headers=False)


if __name__ == "__main__":
    main()
