# TechLearn AI

**Status — Discontinued after Phase 6.** I built this as a learning project and am keeping the code and notes here for reference. I stopped development before public deployment.

## What I built

I wanted to learn how retrieval-augmented generation (RAG) works end to end. TechLearn AI uses Gemini and Qdrant to answer questions about Python, PostgreSQL, Git and Docker using passages from official documentation. I also built interview and coding practice modes, with streamed feedback and links to sources.

## Why I stopped

One question exposed a gap in the project. The app could explain how to abort a Git rebase, yet it struggled with “What is Python?” The original index covered specific tasks and skipped basic definitions.

Adding introductory material helped, but it raised a bigger question for me. What would make someone choose this app over asking a general-purpose AI assistant directly? For everyday programming questions, I couldn’t justify the ongoing work of expanding and maintaining a separate documentation index. I decided to stop here.

## What I learned

I learned how to split documentation into searchable passages, generate embeddings, retrieve evidence and stream cited answers from FastAPI to React. My biggest takeaway was that I should test the questions people actually ask before investing in a larger index.

The [phase-by-phase guide](docs/PHASE_GUIDE.md) explains the implementation. The [progress log](PROGRESS.md) records what I tested and where the prototype fell short.
