# Learning guide

## 1 · Set up the React and FastAPI application

Vite serves frontend/src/main.tsx. Its development proxy sends /health to backend/app/main.py. app/config.py reads server-only settings. Keeping the browser separate makes static hosting inexpensive at the cost of configuring CORS in production. Why keep keys out of Vite variables? Inspect the built JavaScript and try changing the server origin.


## 2 · Index official documentation

ingestion/index.py checks access, splits at headings, caps chunks at 1,600 characters and deduplicates by technology and content hash. A UUID identifies a versioned section. index checks stored IDs before paying the quota cost of embedding a batch. app/providers.py turns each title and passage into 768 numbers representing meaning. Short passages improve precision but can lose context. How would you refresh a changed page without retaining old facts? Change one paragraph in test_index.py and check which ID changes.


## 3 · Retrieve evidence and stream grounded answers

app/rag.py embeds a question, filters Qdrant by technology and keeps up to four matches. Cosine compares vector directions. Local search uses word counts with a title boost, so synonyms are harder. prompt separates instructions from JSON evidence. grounded waits for a full line before validating references. IDs resolve only to retrieved pages. A valid reference cannot prove a claim is accurate. How would you measure hallucinations? Try a wrong claim with a valid ID and inspect the result.


## 4 · Implement the streaming API

app/schemas.py bounds inputs. main.py checks request size and rates before dispatch. stream sends JSON events over SSE, with a completion marker or a safe error. Only first-turn Q&A is cached for five minutes, up to 128 entries. Process-local limits reset on restart. Why exclude reviews from the cache? Submit a test twice, then lower REQUESTS_PER_MINUTE and observe HTTP 429.

## Phase walkthroughs

Read the [detailed guide](docs/PHASE_GUIDE.md) or the [Word copy](docs/TechLearn-AI-Guide.docx). After each phase explanation, update both copies using the Phase 1 format. Review questions and requested changes before moving on.

## 5. Build the developer workspace

App.tsx owns session and panel state. Workspace.tsx collects input and api.ts turns streamed events into partial answers. Markdown.tsx loads only when needed. Panels.tsx groups repeated citation URLs while preserving evidence IDs. In-memory history protects against saving submissions after reload at the cost of losing the session. Why does a response need a done event even after HTTP 200? The detailed answer is in the Phase 5 walkthrough.

## 6. Connect the learning workflows

`run.py` serves the React build and FastAPI together. `api.ts` posts the current task, reads streamed events and checks sources. `history.ts` restores up to 30 sessions per mode in the current tab. The API sees only the last three completed Q&A exchanges. A review searches the documentation using the topic and question, then sends the submission as text for feedback. Why keep history in the tab? It survives refresh without user accounts or a server-side conversation database. It does not sync between devices.
