## 1 · Set up the React and FastAPI application

Local acceptance passed. Pytest passed one health test, the TypeScript production build succeeded, and Uvicorn, Vite and the Vite health proxy returned HTTP 200. See docs/decisions.md for free plan checks. No provider credentials or external shell network available. npm installed from cached packages.


## 2 · Index official documentation

Added 12 allowlisted pages and original offline notes, HTML extraction, deduplication, batches and resumable Qdrant storage. Three tests passed including synthetic extraction and interrupted indexing against a test store. Live fetching, permissions and Qdrant writes remain unverified.


## 3 · Retrieve evidence and stream grounded answers

Ten tests passed. Coverage includes out-of-scope queries, known injection patterns, invalid links, split citations and prompt boundaries. Cloud score cutoff 0.5 is provisional pending live evaluation.


## 4 · Implement the streaming API

13 tests passed. All seven routes exercised locally, including validation, CORS preflight, cache replay, reviews and throttling. Reviews are text-only. Offline exercises use a fixed task per topic with difficulty extensions and a self-review reference. No personalized grading offline.

## Live ingestion checkpoint

The first live run processed all 12 official pages into 210 unique chunks. Qdrant acknowledged 96 writes before Gemini Embedding 2 returned HTTP 429. The original log did not identify the quota window. An unchanged corpus has 114 chunks remaining. Readback of all IDs and a live cited answer are pending.

Offline indexing now waits 15 seconds between new batches, honors numeric retry hints with bounded retries and stops on recognized daily limits. Four focused offline tests passed. No quota increase or paid fallback was enabled.

## Live index verified, first answer pending

The resumed run found 96 existing points and wrote the remaining 114. Qdrant returned all 210 expected IDs across 12 pages. The first Git rebase answer failed citation validation. Its exact marker was not logged, so the cause is unconfirmed.

The parser now checks each ID in grouped citations and ranges, separates inline code from citation markers and reports invalid numeric markers in diagnostics. The prompt lists the permitted IDs. All 14 focused RAG tests passed locally. A fresh cloud question is required to verify the answer and official citation.

## Citation placement

The cloud question reached generation but the validator stopped at the opening line. The full response was unavailable. The stream now holds introductory text until a valid source appears in prose. A completed answer with no citations can trigger one more generation request using the same evidence. Unknown IDs still fail and insufficient evidence skips retries. All 23 focused RAG tests passed locally. The live query remains pending.

## Live RAG verification passed for Git rebase

Qdrant returned all 210 expected IDs from 12 official pages. The query-only run asked “How do I abort an in-progress Git rebase?” and Gemini returned `git rebase --abort`. Citations [3] and [1] both resolved to the [official Git rebase documentation](https://git-scm.com/docs/git-rebase). These are passage IDs on a single page.

This check used the cloud pipeline directly, independent of the default local API mode. It verified one command and source. Coverage across other topics, latency, the deployed API and the browser workflow remain unverified.

## 5. Frontend workspace

Built light and dark React workspaces for Ask AI, Interview and Practice. Navigation and sources collapse into drawers at small widths. Includes session search, grouped citation URLs, keyboard shortcuts, copyable highlighted code, skeletons, cancellation and retry. No default backend mode change.

TypeScript and Vite production build passed. Four DOM groups passed using Node and jsdom, also run with FastAPI in local mode for all five POST endpoints. Streaming and failure fixtures tested split UTF-8 data and interrupted responses. All 12 suggestions matched their intended local topic. Local Chromium startup was blocked. [GitHub Actions](https://github.com/omnagpure/Tech_RAG/actions/runs/51317299523) passed browser checks at 320, 390, 768, 1024 and 1440 pixels and captured 25 screenshots. The checks cover horizontal overflow in main containers, keyboard focus, source controls and a local practice review. Manual screenshot review and live cloud UI performance remain unverified.

The offline npm cache lacked Vitest and the shadcn CLI. This phase uses Node's test runner, native controls, Lucide and Tailwind. The Markdown renderer loads on demand. The frontend catalog mirrors the 12 allowed source URLs and needs to stay in sync with the backend until a shared catalog is integrated. Phase 6 awaits design review.

## 6. Feature integration

[Phase 6 code](https://github.com/omnagpure/Tech_RAG/commit/779a201426756fa998895c2c7af4da696aa78ca3) adds one local server for React and FastAPI. From the root, run `python run.py --cloud` to use Gemini and Qdrant, or `python run.py` for local notes. Both serve http://127.0.0.1:8001 after the build. The launcher leaves .env and the existing index unchanged. No public deployment in this phase.

The tab keeps up to 30 sessions per mode with interrupted streams marked for retry. Failed reviews preserve editable input. Cloud review retrieval includes the generated question. Submissions retain indentation and go to the model as text. Provider connection and quota failures produce separate messages.

30 focused backend tests passed, including all five POST routes and a follow-up with simulated provider HTTP traffic. Five frontend test groups passed against FastAPI with local notes and controlled error streams. [GitHub browser checks](https://github.com/omnagpure/Tech_RAG/actions/runs/51319609987) passed all three workflows, including a reload and follow-up, at widths of 320, 390, 768, 1024 and 1440 pixels.

Cloud startup, the home page, health and four technologies were verified on loopback. The shell blocks external provider traffic. The earlier live Git rebase result covers one direct question. Live browser Q&A, interview and practice with real providers remain pending before Phase 7.

## Phase 6 fix — Introductory Ask AI questions

Reproduced empty sources on the running cloud API for “what is python” and “What is a function in Python?” The original three Python pages cover data structures, classes and exceptions. The old local search also removed technology names before matching. The previous error message did not distinguish a retrieval miss from a model declining to answer.

Added 15 original summaries linked to official documentation across the four technologies. Ask AI matches these by topic alongside existing vector results. They are bundled separately from the 210 Qdrant points. The browser builds an exact citation allowlist from their metadata. A direct question about a technology no longer inherits an unrelated search term and unsourced answers stay out of follow-up prompts.

The production build passed. 34 focused backend tests passed. After adjusting the ranking, 9 related regression cases and all 6 frontend groups passed against local FastAPI. The local preview API and the restarted cloud API both answered “what is python” with the Python tutorial. Cloud mode also returned a cited answer for functions. Live API checks for Python list comprehensions returned a cited interview question and feedback, a practice task with a hint and a cited review with code. One interview review initially failed verification. Resubmission succeeded, and the cause of the intermittent error remains unconfirmed. These were API checks, not live browser tests. Broader topic coverage remains limited.
