# TechLearn AI — Phase-by-phase learning guide

## Phase 1 — Planning and setup

Our goal was to **run the frontend and backend locally** and prove they can communicate before adding AI features.

Open the [Phase 1 commit on GitHub](https://github.com/omnagpure/Tech_RAG/commit/1d7bc30704b515448131f68cc7aad3c7026550ae) to follow the examples. The main branch contains later work. The examples here show the original setup, with spacing adjusted for readability.

### 1. What are we building?

TechLearn AI is a technical learning assistant. It uses **retrieval-augmented generation (RAG)** to answer questions using official documentation.

Imagine you ask, **“What is the difference between Git merge and Git rebase?”**

The planned application searches Git’s documentation for relevant passages, sends those passages and your question to Gemini, then returns an explanation with clickable sources. You can open the sources to check the answer.

| Mode | What you can do |
|---|---|
| Technical Q&A | Ask about a concept and check the documentation behind the explanation. |
| Interview | Choose a topic and difficulty, answer a question and get feedback. |
| Practice | Solve a coding exercise, request a hint and compare your work with a reference solution. |

The initial technologies are Python, SQL using PostgreSQL syntax, Git and Docker.

### 2. System architecture

**What ran in Phase 1?** A React page, a FastAPI server and a development proxy. The full design below shows where the AI components will fit.

```text
Before users ask questions
Official docs → Extract sections → Generate embeddings → Qdrant

When a user asks a question
React → FastAPI → Check the response cache
    Cache hit  → Return the saved answer
    Cache miss → Embed the question → Search Qdrant
               → Send evidence to Gemini → Check citations
               → Stream the answer to React
```

**The ingestion pipeline** prepares documentation in advance. It divides pages into smaller passages, called chunks. An embedding model converts each chunk into a list of numbers that represents its meaning. Qdrant stores each vector with its text and source details.

**The query pipeline** runs when a user asks a question. It embeds the question and searches for similar vectors within the selected technology. Gemini receives those passages as context for its answer.

**Why separate them?** If ten people ask about Git, all ten can search the same index. The server avoids downloading and processing the Git manual ten times. The trade-off is that we need to refresh the index when the documentation changes.

### 3. Technology stack and why we chose it

| Technology | Role | Why it fits |
|---|---|---|
| React | Frontend | Reuse components across chat, interview and practice screens. |
| TypeScript | Type checking | Catch errors such as expecting a number when the API returns text. |
| Vite | Development and builds | Serve the app locally, proxy requests and build production files. |
| Tailwind CSS | Styling | Use consistent spacing, typography and responsive layouts. |
| FastAPI | Backend | Define Python endpoints and handle asynchronous requests. |
| Pydantic | Validation | Check incoming data before it reaches the application. |
| HTTPX | HTTP client | Call external APIs asynchronously from Python. |
| Gemini Flash-Lite | Language model | Generate explanations and feedback from retrieved context. |
| Gemini Embedding 2 | Embeddings | Convert questions and passages into comparable vectors. |
| Qdrant | Vector database | Find similar passages and filter them by technology. |
| Pytest | Backend tests | Check the application automatically after code changes. |

#### Why FastAPI instead of Flask?

Our application spends time waiting for network responses. With `async` and `await`, a request can pause while it waits for a provider, allowing the server to handle other requests. This improves concurrency. It cannot make Gemini finish an individual request faster.

FastAPI also integrates request validation, interactive Swagger API documentation and streaming responses. Flask can support this project too. FastAPI gives us these features together with a small amount of setup.

#### Why use custom Python instead of LangChain?

Using Python and HTTPX directly lets us see which passages Qdrant returned, what evidence went into the prompt and which citations passed validation. That makes debugging and interview explanations easier. The trade-off is that we write and test the orchestration ourselves.

### 4. Free deployment strategy

Our target is **₹0 per month** for a personal portfolio project. These are the planned services. Phase 1 ran locally and did not establish a public deployment or verify account quotas.

| Service | Selected plan | Cost target |
|---|---|---|
| Frontend | [Vercel Hobby](https://vercel.com/docs/plans/hobby) | ₹0 |
| Backend | [Render Free](https://render.com/docs/free) | ₹0 |
| Answer generation | [Gemini free tier](https://ai.google.dev/gemini-api/docs/pricing) | ₹0 |
| Embeddings | Gemini free tier | ₹0 |
| Vector database | [Qdrant Cloud Free](https://qdrant.tech/cloud/) | ₹0 |
| Repository | [GitHub](https://github.com/omnagpure/Tech_RAG) | ₹0 |
| Total monthly target | Within free allowances | ₹0 |

**Why Render?** We originally planned to create a Docker Space on [Hugging Face](https://huggingface.co/docs/hub/spaces-overview). Its creation rules required a paid plan when we checked. We chose Render Free to keep the budget at zero.

- **Render** can spin down after 15 minutes without traffic. The first request may take about a minute to wake the server. Measure cold and warm requests separately.
- **Qdrant** offers 1 GB of RAM and 4 GB of disk on its free cluster. Inactivity can lead to suspension after one week and deletion after four. Keep the indexing scripts reproducible.
- **Gemini** applies [project-specific quotas](https://ai.google.dev/gemini-api/docs/rate-limits). Check the active allowances before indexing. Use an unbilled project and avoid submitting confidential code.
- **Vercel Hobby** is intended for personal, noncommercial use. Review the limits before making the site public.

### 5. Project folder structure

This is the Phase 1 layout. The configuration and learning notes sit beside the two applications so they are easy to find.

```text
Tech_RAG/
├── backend/
│   ├── app/         __init__.py, main.py, config.py
│   ├── tests/       test_api.py
│   └── requirements.txt
├── frontend/
│   ├── src/         main.tsx, style.css
│   ├── index.html
│   ├── package.json, package-lock.json
│   └── tsconfig.json, vite.config.ts
├── docs/            decisions.md
├── .env.example
├── .gitignore
├── PROGRESS.md
└── LEARNING_GUIDE.md
```

**Where should you start reading?** Open `backend/app/main.py` for the API and `frontend/src/main.tsx` for the interface. Look in `config.py` and `vite.config.ts` to see how the two applications get their settings.

The Python dependencies live in `requirements.txt`. The frontend’s `package.json` lists scripts and dependencies. Its lockfile records the resolved versions so another developer can reproduce the installation.

### 6. Understanding the backend code

#### The original backend/app/main.py

```python
from fastapi import FastAPI
from .config import MODE

app = FastAPI(title="TechLearn AI")


@app.get("/health")
async def health():
    return {"status": "ok", "mode": MODE}
```

Let’s read the file line by line.

- `from fastapi import FastAPI` imports the class we use to create the API.
- `from .config import MODE` imports the selected operating mode from the same Python package.
- `app = FastAPI(title="TechLearn AI")` creates the application. The title appears in the interactive documentation.
- `@app.get("/health")` is a decorator. It tells FastAPI which function to call for an HTTP GET request to `/health`.
- `async def health():` defines an asynchronous function. This small example has no external operation to wait for.
- `return` gives FastAPI a Python dictionary. FastAPI converts it into a JSON response.

#### What does the browser receive?

With local mode selected, the expected response is HTTP 200 with this JSON body.

```json
{
  "status": "ok",
  "mode": "local"
}
```

#### Why do we need a health endpoint?

It gives us a simple way to test server availability, check the frontend connection, diagnose startup problems and automate deployment checks. A successful response proves the API can handle this request. Gemini and Qdrant need separate connectivity tests.

### 7. Environment variables

An environment variable lets you change configuration without editing application code. The project includes a template named `.env.example`. Real credentials belong in a private `.env` file in the project root or in the backend host’s secret settings.

```dotenv
TECHLEARN_MODE=local
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
QDRANT_URL=
QDRANT_API_KEY=
QDRANT_COLLECTION=techlearn_v1
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
REQUESTS_PER_MINUTE=10
```

#### How does Python read a setting?

```python
import os

api_key = os.getenv("GEMINI_API_KEY")
```

The backend loads `.env` with `python-dotenv` in `app/config.py`. Then `os.getenv` reads the value by name. If the key is absent, this example returns `None`. Never print a real API key or put it in browser code.

| File | Purpose | Commit to GitHub? |
|---|---|---|
| `.env` | Holds private values for this machine. | No |
| `.env.example` | Shows the variable names and safe defaults. | Yes |
| `.gitignore` | Tells Git which untracked files to exclude. | Yes |

#### Why are there two modes?

Phase 1 introduced the mode switch. The table describes how the complete application uses it.

| Local mode | Cloud mode |
|---|---|
| Runs without provider keys. | Requires Gemini and Qdrant credentials. |
| Matches words against curated study notes. | Searches indexed official documentation using vectors. |
| Returns prepared material for offline practice. | Uses Gemini to generate answers and feedback. |
| Useful for development and demonstrations. | Intended for live RAG evaluation and deployment. |

The allowed origins identify which frontend addresses may read cross-origin responses in a browser. The request limit controls the application’s own traffic. Gemini’s account quota is a separate limit.

### 8. Understanding the frontend

#### The original frontend/src/main.tsx

```tsx
import { createRoot } from "react-dom/client";
import "./style.css";

createRoot(document.getElementById("root")!).render(
  <h1 className="text-3xl">TechLearn AI</h1>
);
```

- `document.getElementById("root")` finds the container in `index.html`.
- The `!` tells TypeScript that we expect this element to exist. If the HTML is missing that element, the application can still fail at runtime.
- `createRoot` gives React control of that container. The `render` call displays the heading.
- The stylesheet imports Tailwind CSS. Its `text-3xl` class sets the heading’s font size.

This first page deliberately displays one heading. It proves the frontend starts and can apply styles. The full learning interface belongs to Phase 5.

#### How does Vite reach FastAPI?

The development server configuration in `frontend/vite.config.ts` contains this proxy.

```typescript
server: {
  proxy: {
    "/api": "http://127.0.0.1:8000",
    "/health": "http://127.0.0.1:8000"
  }
}
```

The frontend runs on port 5173. FastAPI runs on port 8000. If browser code calls `fetch("/health")`, the request follows this route.

```text
Browser → http://localhost:5173/health
        → Vite development proxy
        → http://127.0.0.1:8000/health
        → JSON response back to the browser
```

The development proxy lets the browser use a relative URL. In production the frontend needs the deployed backend URL. FastAPI must allow the frontend’s origin through cross-origin resource sharing (CORS).

### 9. How to run the project locally

Use two PowerShell terminals, Python 3.13 and Node.js 24+ with npm. Adjust the paths to your project folder. Local mode needs no API keys.

#### Terminal 1 — Start the backend

```powershell
cd D:\TechRAG\backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

Uvicorn serves the FastAPI application. In `app.main:app`, the first part identifies the Python module and the last part names the FastAPI object. The `--reload` flag restarts the development server after code changes.

Open the [backend health check](http://localhost:8000/health) and [Swagger API documentation](http://localhost:8000/docs). Swagger lets you try requests before a complete frontend exists.

#### Terminal 2 — Start the frontend

```powershell
cd D:\TechRAG\frontend
npm install
npm run dev
```

Open [the React page](http://localhost:5173/) and leave both terminals running. If Vite shows another port, use the address printed in the terminal.

#### Try it yourself

Open [the health route through Vite](http://localhost:5173/health) and compare it with the direct backend response. Stop Uvicorn with Ctrl+C in Terminal 1. Refresh the React page and the proxied health route. Which one still works?

The heading can still load because Vite serves it. The health request fails because Vite needs FastAPI to answer it. Restart Uvicorn and try again. This exercise shows how to isolate a frontend problem from a backend problem.

### 10. What we actually tested in Phase 1

Later commits may have more tests. These results belong to the Phase 1 commit.

| Check | Phase 1 result |
|---|---|
| FastAPI server startup | Passed |
| Backend health endpoint | HTTP 200 |
| React development server | HTTP 200 |
| Frontend-to-backend health proxy | HTTP 200 |
| TypeScript compilation | Passed |
| Production frontend build | Passed |
| Pytest health test | 1 passed |
| Gemini connectivity | Pending |
| Qdrant connectivity | Pending |
| Public deployment | Pending |

**How can you repeat the checks?** From `backend`, install Pytest if needed with `python -m pip install pytest` and run `python -m pytest -q`. From `frontend`, run `npm run build` to type-check the code and generate production files.

Phase 1 measured no AI latency. A health check cannot predict Gemini response time.

### 11. Interview preparation

Try answering each question aloud before reading the sample answer. Point to the relevant file or local test when you explain a choice.

#### Q1. Why did you choose FastAPI?

I chose FastAPI because the application makes several network requests. Asynchronous handlers let it serve other requests while it waits. I also get input validation and interactive API documentation, which help me test endpoints independently.

#### Q2. Why separate the frontend and backend?

The React frontend handles interaction. The Python backend owns provider credentials, retrieval and generation. I can deploy each separately and reuse the same API for another client. The trade-off is that I need to configure the production API URL and CORS.

#### Q3. Why use a vector database?

A vector database lets me search by similarity in meaning. A question about replaying commits could lead to documentation about rebase even if the user never types the word “rebase.” A technology filter keeps the search focused on Git.

#### Q4. Why use RAG when Gemini already knows programming?

RAG gives Gemini relevant passages from official documentation and lets the application link back to them. That can reduce unsupported claims and make answers easier to verify. I still need to check whether the evidence supports each claim.

#### Q5. How will you optimize performance?

I plan to index documentation ahead of time, retrieve a small number of relevant passages, use asynchronous network requests, cache repeated answers and stream the response. I would measure retrieval time, time to first token and total answer time separately.

### 12. Decisions to review

| Decision | Current choice | Why keep it? |
|---|---|---|
| Backend hosting | Render Free | Meets the budget target. Check whether the cold start is acceptable for a live demo. |
| RAG implementation | Custom Python | Makes each step easy to inspect and explain. We own the tests and error handling. |
| Development modes | Local and cloud | Keeps development possible without credentials. Evaluate actual AI quality in cloud mode. |

**Phase 1 passed its local checks.** Both applications ran locally and the proxy reached FastAPI. Before moving on, try explaining why there are two servers, where the API keys belong and what the health test proves.

**What would you change?** Review the hosting choice, architecture and local setup. Record any revisions here before starting the next walkthrough.
