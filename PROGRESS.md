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
