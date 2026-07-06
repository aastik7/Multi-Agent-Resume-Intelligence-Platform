# Multi-Agent Resume Intelligence Platform

> A sequential multi-agent pipeline using **LangGraph** that parses resumes, runs real-time web research via **Tavily Search**, performs semantic skill-gap analysis via **cosine similarity**, and generates ATS-optimized resumes and cover letters — all served through a **Next.js** frontend with real-time SSE streaming.

---

## Architecture

```
User (Next.js)
    ↓ REST + SSE
FastAPI Backend
    ↓ LangGraph StateGraph
┌──────────────────────────────────────────────────┐
│  Agent 1: Resume Parser       (LLM)              │
│  Agent 2: JD Analyzer         (LLM)              │
│  Agent 3: Web Researcher      (Tavily Search)    │
│  Agent 4: Skill Gap Analyzer  (cosine similarity)│
│  Agent 5: Resume Generator    (LLM)              │
│  Agent 6: Cover Letter Gen.   (LLM)              │
└──────────────────────────────────────────────────┘
```

---

## Tech Stack

| Component | Technology |
|---|---|
| Backend | Python 3.11, FastAPI |
| Agent Orchestration | LangGraph (StateGraph) |
| LLM | Google Gemini or OpenAI (switchable) |
| Web Research | Tavily Search API |
| Semantic Analysis | sentence-transformers (all-MiniLM-L6-v2) |
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind |
| Real-time Updates | Server-Sent Events (SSE) |
| PDF Parsing | PyMuPDF (fitz) |
| Containerization | Docker + Docker Compose |

---

## Quick Start

### 1. Clone & configure

```bash
# Copy environment file
cp .env.example .env

# Edit .env with your API keys:
#   GEMINI_API_KEY or OPENAI_API_KEY
#   TAVILY_API_KEY  (get free at https://tavily.com)
#   LLM_PROVIDER=gemini  (or "openai")
```

> ⚠️ **REMINDER**: Get your FREE Tavily API key at https://tavily.com
> Without it, the web research step is gracefully skipped and everything else still works.

### 2. Run with Docker (recommended)

```bash
docker-compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- Swagger docs: http://localhost:8000/docs

### 3. Run locally (development)

**Backend:**
```bash
cd backend
pip install -r requirements.txt

# Set env vars (copy from .env.example)
# Then run:
python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
# Runs at http://localhost:3000
```

---

## Switching LLM Providers

In your `.env` file:

```bash
# Use Gemini (default — free at aistudio.google.com)
LLM_PROVIDER=gemini
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-1.5-flash   # or gemini-1.5-pro

# Use OpenAI instead
LLM_PROVIDER=openai
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gpt-4o             # or gpt-4o-mini
```

No code changes needed — the `llm_provider.py` factory handles everything.

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/analyze` | Start pipeline (multipart form: `resume_text`/`resume_file` + `job_description`) |
| GET | `/api/stream/{job_id}` | SSE stream of real-time agent events |
| GET | `/api/results/{job_id}` | Fetch final structured results |
| GET | `/api/health` | Health check + provider info |

---

## Interview Talking Points

### What is LangGraph?
LangGraph is a library built on top of LangChain for building **stateful, multi-actor applications** with LLMs. Instead of a simple chain, it uses a `StateGraph` — a directed graph where each node is an agent function that reads from and writes to a shared `TypedDict` state object. This enables sophisticated workflows like sequential pipelines, branching logic, and human-in-the-loop patterns.

### How does the cosine similarity work?
Each skill (from the resume and JD) is encoded into a **dense vector embedding** using `sentence-transformers`' `all-MiniLM-L6-v2` model — a 384-dimensional representation capturing semantic meaning. We then compute the **cosine similarity** between each JD skill vector and all candidate skill vectors. If the maximum similarity exceeds a threshold (0.55), the JD skill is considered "matched," even if the exact wording differs (e.g., "React.js" ≈ "React" ≈ "ReactJS").

### What is Tavily Search?
Tavily is an AI-optimized search API designed specifically for LLM agents. Unlike a raw Google search, Tavily returns clean, structured content without ads/noise. Agent 3 queries it for current job market trends and in-demand skills for the target role, which then informs both the ATS resume rewrite and cover letter.

### How does SSE streaming work?
The backend uses FastAPI's `StreamingResponse` with `text/event-stream` media type. When a job starts, it creates an `asyncio.Queue` keyed by `job_id`. The LangGraph pipeline runs in a background thread via `ThreadPoolExecutor`. Each agent emits events to the queue (before and after running). The SSE endpoint streams from this queue to the frontend using `await asyncio.wait_for(queue.get(), timeout=30)`. The Next.js frontend connects via the browser's native `EventSource` API.

### Why FastAPI + background threads?
FastAPI is async-native, which is perfect for SSE. But LangGraph/LLM calls are synchronous (blocking). By running the pipeline in a `ThreadPoolExecutor` thread and using `asyncio.Queue` as the bridge, we keep the event loop unblocked for streaming while the heavy LLM work runs in parallel.

---

## Project Structure

```
├── backend/
│   ├── agents/
│   │   ├── resume_parser.py       # Agent 1
│   │   ├── jd_analyzer.py         # Agent 2
│   │   ├── web_researcher.py      # Agent 3 (Tavily)
│   │   ├── skill_gap_analyzer.py  # Agent 4 (cosine similarity)
│   │   ├── resume_generator.py    # Agent 5
│   │   └── cover_letter_generator.py # Agent 6
│   ├── graph/
│   │   └── pipeline.py            # LangGraph StateGraph
│   ├── models/
│   │   └── schemas.py             # Pydantic schemas + AgentState
│   ├── llm_provider.py            # Gemini/OpenAI factory
│   ├── main.py                    # FastAPI app + SSE
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── app/
│   │   ├── page.tsx               # Upload page
│   │   ├── analysis/page.tsx      # SSE real-time tracking
│   │   └── results/page.tsx       # Final results
│   ├── globals.css
│   └── Dockerfile
├── docker-compose.yml
├── .env.example
└── README.md
```
