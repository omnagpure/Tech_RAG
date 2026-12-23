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

## Phase 2 — Documentation ingestion

**Goal:** Prepare official documentation for search before anyone asks a question. The [Phase 2 commit](https://github.com/omnagpure/Tech_RAG/commit/2404d5fb6fb97d9dd33b618f0d617cb2b5ed319d) contains the indexer. Qdrant confirmed all 210 expected chunk IDs across the 12 pages.

### 1. What problem are we solving?

Imagine someone asks, **“How do I cancel a Git rebase?”** The relevant instruction occupies only a small part of the Git manual. Preparing searchable sections ahead of time lets us find that passage without fetching the entire manual for each question.

### 2. How does the pipeline work?

```text
Official pages → Check access → Download HTML → Clean text
    → Split by section → Attach source details → Remove repeats
    → Embed missing passages → Store points in Qdrant
```

The entry point in `backend/ingestion/index.py` calls three functions in order.

```python
rows = await collect(client)
await ensure_collection(cloud)
print("New points:", await index(cloud, rows))
```

- `collect()` downloads the selected pages and returns unique passages.
- `ensure_collection()` creates or checks the Qdrant collection and indexes the technology field for filtering.
- `index()` embeds and stores passages whose IDs are missing.

### 3. Which documentation did we choose?

The source list in `backend/app/sources.json` contains 12 URLs, three per technology. Each row below links to one example.

| Documentation | Selected topics |
|---|---|
| [Python 3.13](https://docs.python.org/3.13/tutorial/datastructures.html) | Lists and comprehensions, generators, exceptions |
| [PostgreSQL 17](https://www.postgresql.org/docs/17/tutorial-join.html) | Joins, aggregate functions, transactions |
| [Git](https://git-scm.com/docs/git-rebase) | Rebase, merge, restore |
| [Docker](https://docs.docker.com/engine/storage/volumes/) | Build cache, volumes, multi-stage builds |

Git and Docker use the label `rolling` because their pages change at the same URLs. Local mode uses short study notes. Cloud indexing reads the actual pages.

### 4. How do we collect and clean the text?

The collector reads each site’s `robots.txt`, checks access and spaces out requests. Source licences are listed in `docs/sources.md`. The extractor uses lxml to find the main content, remove menus and scripts, and normalize spacing in prose while keeping internal code indentation.

### 5. What is section-aware chunking?

A **chunk** is a small passage we can search independently. The extractor starts a new chunk at a heading or when adding more text would exceed 1,600 characters.

```python
if buffer and (heading or len(buffer) + len(text) + 2 > LIMIT):
    yield chunk(source, title, buffer)
    buffer = ""
```

The buffer holds the current passage. The two extra characters account for the blank line between paragraphs. Python’s `yield` returns one chunk and lets the function resume at the next line when the caller requests another.

For example, these two sections of simplified HTML produce two separate chunks.

```html
<h2>Rebase</h2><p>Replay commits.</p>
<h2>Abort</h2><pre>git rebase --abort</pre>
```

The second chunk contains the command. Its heading gives the command context. A very long code block can still be split, so 1,600 characters is a starting point to evaluate.

### 6. What information travels with a chunk?

The `chunk()` function in `backend/app/catalog.py` builds each record. Here is the second record from the example, with shortened identifiers.

| Field | Example value |
|---|---|
| technology and version | git, rolling |
| title | Rebase branches · Abort |
| url | https://git-scm.com/docs/git-rebase |
| text | git rebase --abort |
| content_hash | 91a1493e… |
| chunk_id | e00b21d6… |

The content hash identifies identical text within a technology. A stable UUID combines the URL, version, title and content hash. The same unchanged section gets the same ID on each run.

### 7. What is an embedding?

An embedding represents text as a list of numbers. The goal is for related phrases such as “cancel a rebase” and “abort a rebase” to have similar vectors. In `backend/app/providers.py`, `Cloud.embed()` requests 768 numbers per passage from Gemini Embedding 2 and checks the returned sizes.

### 8. What does Qdrant store?

A Qdrant point contains an ID, a vector and a payload. The payload holds the original passage and source details for a future citation. The collection uses cosine similarity to compare vector directions. The technology field lets a search focus on Git.

### 9. How does interrupted indexing resume?

```python
for batch in batched(rows, 16):
    # Look up the batch IDs in Qdrant first.
    existing = {r["id"] for r in stored}
    pending = [r for r in batch if r["chunk_id"] not in existing]
    if not pending:
        continue
```

This excerpt omits the database call that fills `stored`. If 16 of 17 chunks are already saved, the next run embeds only the missing one. It still downloads and parses the pages again. A changed manual needs a fresh collection because old points are not automatically deleted.

### 10. How do we run it, and what was verified?

For live indexing, configure the Gemini key, Qdrant URL and Qdrant key in the private root `.env` file. The following command makes external requests, consumes embedding quota and writes to Qdrant. It is separate from starting FastAPI.

```powershell
cd D:\TechRAG\backend
python -m ingestion.index
```

| Recorded Phase 2 check | Result |
|---|---|
| Existing API health test | Passed |
| Section extraction on sample HTML | Passed |
| Resume after 16 of 17 chunks in a test store | Passed |
| Live indexing and retrieval | 210/210 IDs verified. Git query passed. |

### 11. Interview preparation

#### Why pre-index documentation?

I process the pages once so many questions can reuse the index. I need to refresh it when the source changes.

#### Why use both a hash and a chunk ID?

The hash detects duplicate text. The stable ID tells Qdrant which versioned section has already been stored, so an interrupted run can skip completed work.

#### Why keep the original text if we have vectors?

Vectors help rank passages. The model needs readable evidence, and the user needs a source link to check the answer.

### 12. Decisions to review

Before expanding beyond 12 pages, check whether “cancel a rebase” finds the right passage.


## Phase 3 — The RAG pipeline

**Goal.** Find relevant documentation for a question and generate an answer the reader can check. The [Phase 3 commit](https://github.com/omnagpure/Tech_RAG/commit/50015fea317c1c5148d618d7da9f7a030a5f67be) implements this flow in `backend/app/rag.py`. The Git example below comes from a live Gemini and Qdrant check.

### 1. What happens when someone asks a question?

Suppose the user selects Git and asks, **“How do I cancel a rebase?”** Phase 2 prepares the searchable passages. Phase 3 uses them at question time.

```text
Question → Embed query → Search Git passages in Qdrant
         → Give evidence to Gemini → Check citations
         → Return answer and source links
```

**Retrieval** finds relevant passages. **Augmentation** adds those passages to the model’s input. **Generation** turns that evidence into an explanation.

### 2. How does the query become searchable?

The `answer()` function reads the question. For a short follow-up like “How do I cancel it?”, it can include the previous question to clarify what “it” means.

In cloud mode, `retrieve()` asks the same embedding model used during indexing to turn the question into a 768-dimensional vector.

```python
(vector,) = await cloud.embed(
    [f"task: question answering | query: {query}"]
)
```

The comma unpacks the single vector returned in a batch. The goal is for “cancel a rebase” to match a passage about “abort” even when the wording differs.

### 3. Which passages reach Gemini?

| Qdrant setting | Purpose |
|---|---|
| Technology filter | Restrict this search to Git. |
| K = 4 | Retrieve at most four passages. Fewer can qualify. |
| Score threshold = 0.5 | Reject weaker matches. This is a provisional similarity cutoff, not a probability. |
| With payload | Return the text and source details alongside each match. |

The backend also checks the source URL, technology and expected chunk ID. It skips passages matching known prompt-injection patterns.

### 4. How is the prompt constructed?

`prompt()` assigns a number to each passage. The system instruction tells Gemini to use the supplied evidence, cite its numbers and return `INSUFFICIENT` if the material cannot support an answer. The request and passages are separate JSON data. This helps prevent instructions embedded in documentation from taking control of the answer.

### 5. How are citations and streaming handled?

Suppose the first retrieved passage describes the abort option. An illustrative answer would be “[1] To cancel an in-progress rebase, run `git rebase --abort`.” The backend maps [1] to the stored URL for the [Git rebase manual](https://git-scm.com/docs/git-rebase).

`generate()` reads the streamed Gemini response. `grounded()` checks complete lines and holds opening text until a valid citation appears. An uncited answer can trigger one more generation using the same passages. `validate_line()` rejects unknown numeric references and unexpected links in prose.

**What does this guarantee?** The source number points to a retrieved passage. A real citation can still accompany an incorrect claim. Evaluating whether each passage actually supports the answer is a separate task.

### 6. What happens when evidence is missing?

If no valid passage remains or Gemini returns `INSUFFICIENT`, the pipeline returns a message saying it could not find enough evidence and an empty source list. A malformed citation raises a validation error instead.

| Local Q&A | Cloud Q&A |
|---|---|
| Compares word counts and boosts matching headings. | Compares Gemini vectors in Qdrant. |
| Returns up to two prepared notes. | Generates an answer from up to four retrieved passages. |

### 7. What did we verify?

The Phase 3 checkpoint recorded **10 passing tests across the project**, including the earlier tests. The new checks covered technology filtering, unsupported questions, selected injection patterns, prompt separation, invented references and split citations.

One live cloud query passed the command and source check. Broader answer quality, the best retrieval threshold and response times remain unmeasured.

### 8. Interview preparation

#### Why retrieve only four passages?

Four is an initial balance between evidence coverage and prompt size. I would compare retrieval quality and latency at different values before choosing a final limit.

#### How do you reduce hallucinations?

I give the model selected evidence, allow it to decline when evidence is weak and resolve citation numbers to stored URLs. I still need to check whether the claims follow from those passages.

#### Why use an embedding model and a generation model?

The embedding model makes questions and documents comparable for search. The generation model reads the retrieved text and explains it to the user.


## Phase 4 — FastAPI backend

**Goal.** Let the frontend ask questions, start interviews and submit solutions through one API. The [Phase 4 commit](https://github.com/omnagpure/Tech_RAG/commit/110639176ddb8842998b243607e76367d83ca41d) connects the routes in `backend/app/main.py` to the RAG pipeline in `rag.py`.

### 1. What happens when you press Send?

Imagine you select Git and ask “How do I cancel a rebase?” The browser sends a POST request to `/api/ask` with a JSON body.

```json
{
  "technology": "git",
  "question": "How do I cancel a rebase?",
  "history": []
}
```

FastAPI checks the request limits and validates the fields. For this first question, it looks for a saved response. If none is available, it calls the answer pipeline and streams the result.

### 2. What are the seven endpoints?

An endpoint is a combination of an HTTP method and a path. Here, GET reads information and POST submits a question, activity or answer.

| Endpoint | Purpose |
|---|---|
| GET /health | Report server status and operating mode. |
| GET /api/technologies | List technologies and topics. |
| POST /api/ask | Answer a technical question. |
| POST /api/interview | Generate an interview question. |
| POST /api/interview/review | Review a submitted answer. |
| POST /api/practice | Generate a coding task with a hint. |
| POST /api/practice/review | Review a solution as text without executing it. |

### 3. How does a route call the RAG pipeline?

```python
@app.post("/api/ask")
async def ask(request: Request, data: Ask):
    return stream(request, "ask", data)
```

The decorator registers the route. The Request object provides access to shared server state. The Ask model describes the expected JSON. The shared stream function selects the action and delivers the response. All five POST routes share this logic.

### 4. How does validation work?

In `backend/app/schemas.py`, Pydantic accepts python, sql, git or docker. A question must contain 2–1,200 characters after trimming. A request may include three previous question-and-answer pairs. The client supplies that history. Invalid fields produce HTTP 422 before the model is called.

### 5. How does caching improve performance?

```python
cacheable = action == "ask" and not data["history"]
```

The backend hashes the validated request to identify exact repeats. It keeps up to 128 completed first-turn responses for five minutes each. A cache hit replays the saved events, avoiding new embedding, retrieval and generation calls.

A follow-up such as “How do I cancel it?” could refer to a merge in one conversation and a rebase in another. Requests with history and personalized reviews skip the cache. The cache lives in memory and clears when the server restarts.

### 6. How does streaming work?

The server reuses an asynchronous HTTP client so other requests can make progress while a provider responds. StreamingResponse sends JSON events in Server-Sent Events (SSE) format. The frontend can display text as it arrives, then show sources and mark the answer complete when it receives the done event.

```text
Success → text events → sources → done
Failure during generation → error
```

A stream can start with HTTP 200 and still fail later. The frontend must check the final event before treating the answer as complete. The backend limits generation and retrieval together to 50 seconds.

### 7. How does the API control usage?

- The default limit is 10 POST requests per client IP per minute, shared across the five routes. Excess requests receive HTTP 429 and a Retry-After header.
- A request body over 24,000 bytes receives HTTP 413. A practice submission also has a separate 6,500-character limit.
- CORS identifies which frontend origins a browser may allow to read API responses. It does not authenticate callers.
- Local mode provides prepared questions and references for self-review. Cloud mode is designed to give personalized feedback through Gemini.

**Recorded results.** The Phase 4 checkpoint reported 13 passing tests across the project. Local checks covered all seven routes, request validation, CORS preflight, cache replay and rate limiting. Live cloud quality, public deployment and latency remained unverified.

### 8. Interview preparation

#### Why use asynchronous endpoints?

Network calls spend time waiting. Async lets the server handle other work during those waits. Streaming lets the user start reading while the remaining answer arrives.

#### Why keep the cache in memory?

It keeps a single free instance simple and inexpensive. Each process has its own cache and rate counters, so multiple instances would need coordination for shared limits.


## Phase 5 — Frontend design

**Goal.** Build a learning workspace that opens directly on a question editor. The default theme uses a white canvas, a neutral sidebar and blue for actions, focus and selection. Dark mode uses the same spacing and layout.

### 1. How is the interface organized?

`frontend/src/App.tsx` keeps track of the active mode, session, technology and panels. The central workspace expands when a panel closes. On smaller screens, navigation and sources open as dialogs so the editor still has room.

| File in frontend/src | Responsibility |
|---|---|
| Workspace.tsx | Question editor, activities, hints and answer review |
| Panels.tsx | Navigation, session search and grouped source cards |
| Markdown.tsx | Markdown, syntax highlighting and code copying |
| api.ts | Request data, cancellation and streamed responses |
| catalog.ts | Supported technologies, topics and documentation links |
| style.css and panels.css | Theme colors, spacing and responsive layouts |

### 2. How does Ask AI work?

Selecting a technology updates the suggested questions. A click sends the question. You can also type your own question and press Enter. Shift+Enter inserts a new line.

```text
Composer → POST /api/ask → Read streamed events
         → Render text → Attach sources → Confirm completion
```

The browser keeps recent conversations in memory. Follow-up requests include at most three earlier exchanges. Reloading the page clears those conversations. The theme preference stays on the device.

### 3. How do interview and practice differ?

Both modes start with technology, topic and difficulty. Interview asks for an explanation. Practice accepts code as text and offers an optional hint. The browser never executes a submission. Local mode shows reference material for self-review. Personalized feedback requires the cloud backend.

### 4. Why are some sources grouped together?

Two passages can come from the same page. For example, the live Git rebase answer cited [1] and [3]. The panel groups them by URL, shows both numbers and links to the manual once. The frontend accepts only source pages from the selected technology’s documentation list.

### 5. How does streaming handle failures?

The browser reads a POST response as a stream of JSON events. A network packet can split a character or a JSON object. TextDecoderStream handles split characters, and the event reader holds incomplete messages until the next part arrives.

A skeleton appears while the answer starts. Stop cancels the request. An error or a connection that ends before the done event gives the user a retry option. A failed exchange stays out of the next question’s context.

### 6. Which controls work from the keyboard?

| Shortcut | Action |
|---|---|
| / | Focus the editor |
| Alt + N | New chat |
| Ctrl or Command + K | Search recent sessions |
| Alt + B | Toggle navigation |
| Alt + S | Toggle sources |
| Ctrl or Command + Enter | Submit an interview answer or solution |
| Escape | Close a dialog or the sources panel |

### 7. How did we check the interface?

The TypeScript production build passed. Four DOM test groups covered navigation, Q&A, interview and practice, and stream handling. The local FastAPI run exercised all five POST routes. Simulated events covered partial responses, repeated source URLs and invalid source links.

[Browser checks](https://github.com/omnagpure/Tech_RAG/actions/runs/51317299523) passed at widths of 320, 390, 768, 1,024 and 1,440 pixels using the local backend. They checked keyboard focus, sources, practice review and horizontal overflow, and captured 25 screenshots. Public load time remains unmeasured.

### 8. Interview preparation

#### Why load Markdown separately?

The empty workspace needs only the editor and controls. React loads the Markdown renderer on the first response, reducing the initial JavaScript download.

#### Why use a streamed fetch request?

The browser can submit a question and conversation history as JSON in a POST request. The same connection delivers the response in parts. Explicit completion and error events let the UI distinguish a finished answer from an interrupted one.


## Phase 6 — Feature integration

### 1. What did we build?

We connected Ask AI, Interview and Practice to the same FastAPI server. One command now starts the app. Your current tab remembers recent sessions after a refresh.

### 2. How do I start it?

From D:\TechRAG, run `python run.py --cloud` and open [TechLearn AI](http://127.0.0.1:8001). Keep the terminal open. The server reads the root .env and uses the existing Qdrant index. Each live request can use provider quota.

Run `python run.py` for local study notes and self-review. Cloud mode means the server is configured for Gemini and Qdrant. A successful answer with sources confirms the request reached them on a fresh server.

### 3. What happens when I ask a question?

Suppose you select Git and ask how to abort a rebase. FastAPI embeds the question, searches the indexed Git documentation, and sends relevant passages to Gemini. The backend checks the citation numbers against those passages. React displays the text and links to the Git manual.

```text
React → FastAPI → Query embedding → Qdrant
      → Gemini → Citation checks → Stream to React
```

### 4. How does a follow-up work?

If you then ask “What does that do?”, the backend can use your previous question to search for the same topic. React sends at most three completed exchanges. Failed or interrupted answers stay out of this context.

### 5. How does feedback work?

Interview generates a question at the chosen difficulty. Practice generates an exercise and can include a hidden hint. For a review, the browser sends the task and your submission separately. The backend searches using the topic and task. Gemini receives the evidence and your submission as text. Your code keeps its indentation and is never executed.

### 6. What happens if the connection drops?

The browser marks an unfinished answer as stopped and allows a retry. If a review fails, you can edit your submission and send it again. Up to 30 sessions stay in the tab’s sessionStorage, with separate lists for local and cloud mode. Unsaved drafts can still be lost on refresh.

### 7. Which files should I remember?

- `run.py` builds React and starts FastAPI on one address.
- `frontend/src/api.ts` prepares requests and reads the response stream.
- `frontend/src/history.ts` saves and restores the tab’s sessions.
- `backend/app/rag.py` retrieves evidence and checks citations.

### 8. Interview preparation

#### Why do we send only three earlier exchanges?

A short history helps resolve follow-ups while limiting the prompt size. Older details may need to be repeated.

#### How did you check the integration?

I tested all five POST routes with FastAPI and exercised the cloud pipeline with simulated provider responses. The earlier live Git rebase check verified one question. A live browser check of all three workflows is still pending.
