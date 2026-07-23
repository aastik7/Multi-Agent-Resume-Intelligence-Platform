# Multi-Agent Resume Intelligence Platform

An explainable, event-driven AI workflow that turns a résumé and job description
into a structured skill-alignment report, current market context, an
ATS-conscious résumé rewrite, and a tailored cover letter.

The project is built as a six-stage LangGraph workflow behind FastAPI, with
real-time progress streamed to a Next.js interface through Server-Sent Events
(SSE). It combines LLM reasoning with deterministic scoring rather than asking
one model to produce an opaque answer.

## Why this project is more than an LLM wrapper

- **Specialized workflow:** six bounded agents share a typed state instead of
  using one oversized prompt.
- **Contract-validated outputs:** LLM JSON is extracted defensively and
  validated with Pydantic before another agent can consume it.
- **Explainable hybrid matching:** exact normalized matches are resolved first;
  MiniLM embeddings and cosine similarity handle semantic variants.
- **Auditable scoring:** required and preferred skill coverage, weights, match
  method, and semantic threshold are returned with the score.
- **Safe async bridge:** blocking LLM/LangGraph work runs in a worker pool while
  events are scheduled safely onto FastAPI's event loop for SSE delivery.
- **Evidence-grounded generation:** prompts explicitly prohibit invented
  metrics, skills, employers, and achievements.
- **Graceful degradation:** Tavily research can fail or be unconfigured without
  preventing the remaining stages from completing.
- **Provider portability:** Gemini and OpenAI are selected through configuration
  without changing agent code.

## System architecture

```mermaid
flowchart LR
    U["Browser · Next.js 16"] -->|"POST multipart"| API["FastAPI API"]
    API -->|"202 + job_id"| U
    API --> POOL["ThreadPoolExecutor"]
    POOL --> GRAPH["LangGraph StateGraph"]

    GRAPH --> A1["1 · Resume Parser"]
    A1 --> A2["2 · JD Analyzer"]
    A2 --> A3["3 · Web Researcher"]
    A3 --> A4["4 · Skill Gap Analyzer"]
    A4 --> A5["5 · Resume Generator"]
    A5 --> A6["6 · Cover Letter Generator"]

    A1 -.-> STATE["Shared typed AgentState"]
    A2 -.-> STATE
    A3 -.-> STATE
    A4 -.-> STATE
    A5 -.-> STATE
    A6 -.-> STATE

    GRAPH -->|"thread-safe event handoff"| Q["asyncio.Queue per job"]
    Q -->|"SSE progress stream"| U
    GRAPH --> STORE["In-memory result store"]
    STORE -->|"GET results/job_id"| U
```

### End-to-end request flow

1. The browser submits résumé text or a PDF plus a job description.
2. FastAPI validates file type, upload size, extracted text, and request length.
3. The API creates a UUID job, allocates its event queue, returns HTTP `202`, and
   moves the blocking workflow to a bounded worker pool.
4. LangGraph passes a shared `AgentState` through six deterministic stages.
5. Each stage emits `agent_start` and `agent_done` events. Because the graph runs
   in a worker thread, event writes use `call_soon_threadsafe` to return to the
   owning asyncio event loop.
6. The browser consumes those events through native `EventSource` while the API
   remains responsive.
7. The final graph state is stored by job ID and fetched by the results page.

## The six agents

| Stage | Responsibility | Main output |
|---|---|---|
| Resume Parser | Converts unstructured résumé text into validated candidate data | Skills, experience, education, contact data |
| JD Analyzer | Separates must-have and nice-to-have requirements | Required/preferred skills, ATS terms, role metadata |
| Web Researcher | Enriches the analysis with current role and market context | Trends, in-demand skills, source URLs |
| Skill Gap Analyzer | Runs exact and semantic matching, then deterministic weighting | Alignment score, gaps, match evidence, breakdown |
| Resume Generator | Reorders and rewrites supplied evidence for the target role | Editable ATS-conscious résumé |
| Cover Letter Generator | Connects candidate evidence to role requirements | Editable, role-specific cover letter |

## Explainable skill scoring

The scoring path is deliberately split between deterministic code and LLM
reasoning:

1. Skill labels are normalized and deduplicated.
2. Exact normalized matches receive a score of `1.0` and method `exact`.
3. Remaining JD skills and candidate skills are embedded with
   `all-MiniLM-L6-v2`.
4. Each remaining JD skill is compared against every candidate skill using
   cosine similarity.
5. A configurable threshold (default `0.55`) decides whether the best semantic
   candidate is a match.
6. When both categories exist, required coverage contributes 70% and preferred
   coverage contributes 30%.
7. If a JD only has one category, that category receives 100% of the weight.
   This avoids the earlier edge case where a perfect required-only match could
   never score above 70.

The returned breakdown makes the result inspectable:

```json
{
  "fit_score": 85.0,
  "score_breakdown": {
    "required": { "matched": 4, "total": 5, "coverage": 80.0, "weight": 70 },
    "preferred": { "matched": 2, "total": 2, "coverage": 100.0, "weight": 30 }
  },
  "semantic_threshold": 0.55
}
```

This is a **skill-alignment score**, not a hiring probability. Experience
quality, seniority, interview performance, and company-specific evaluation are
outside its scope.

## Tech stack

| Layer | Technology | Reason |
|---|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 | Typed, interactive App Router UI |
| API | FastAPI, Python 3.11, Pydantic 2 | Async streaming and validated contracts |
| Orchestration | LangGraph `StateGraph` | Explicit workflow nodes and shared state |
| LLM adapter | LangChain with Gemini or OpenAI | Provider-neutral agent interface |
| Retrieval | Tavily Search API | Current external market context |
| Semantic matching | sentence-transformers, NumPy, scikit-learn | Local embeddings and cosine similarity |
| Document ingestion | PyMuPDF | PDF text extraction |
| Live updates | SSE, `asyncio.Queue`, `EventSource` | One-way progress without WebSocket complexity |
| Runtime | Docker, Docker Compose | Reproducible two-service environment |

## API

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/analyze` | Validate input, start a job, return `202` and `job_id` |
| `GET` | `/api/stream/{job_id}` | Stream agent lifecycle events through SSE |
| `GET` | `/api/results/{job_id}` | Return the consolidated final state |
| `GET` | `/api/health` | Report service, provider, Tavily, and version status |
| `GET` | `/api/provider` | Report the active model provider |

Interactive OpenAPI documentation is available at
`http://localhost:8000/docs`.

## Run locally

### Docker Compose

```bash
cp .env.example .env
# Add at least one configured LLM API key.
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`
- OpenAPI: `http://localhost:8000/docs`

The frontend API URL is a Next.js public build-time variable, so Compose passes
`NEXT_PUBLIC_API_URL` as a Docker build argument. The browser-facing default is
`http://localhost:8000`; the internal Docker hostname `backend` is not exposed
to the user's browser.

### Local development

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload --port 8000
```

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `LLM_PROVIDER` | `gemini` | Select `gemini` or `openai` |
| `GEMINI_MODEL` | `gemini-1.5-flash` | Gemini model identifier |
| `OPENAI_MODEL` | `gpt-4o` | OpenAI model identifier |
| `TAVILY_API_KEY` | none | Enables live web research |
| `SKILL_MATCH_THRESHOLD` | `0.55` | Minimum semantic cosine similarity |
| `MAX_UPLOAD_MB` | `5` | Upload safety limit |
| `MAX_TEXT_CHARS` | `100000` | Extracted input safety limit |
| `CORS_ORIGINS` | `http://localhost:3000` | Allowed browser origins |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Browser-visible API base URL |

## Tests and verification

The backend includes deterministic unit tests for the two high-risk boundaries:
LLM structured-output parsing and weighted skill scoring.

```bash
python -m unittest discover -s backend/tests -v
python -m compileall -q backend
cd frontend
npm run lint
npm run build
```

## Design decisions and trade-offs

### Why SSE instead of WebSockets?

Progress is one-directional: server to browser. SSE provides automatic browser
reconnection, a simple HTTP transport, and native `EventSource` support without
the lifecycle overhead of a bidirectional socket.

### Why a worker pool?

FastAPI's event loop should not be blocked by synchronous LLM, embedding, and
LangGraph calls. A bounded pool isolates that work while the async server keeps
streaming and accepting requests.

### Why not let the LLM calculate the score?

An LLM-generated number is difficult to reproduce or audit. Deterministic
coverage and weighting make the score testable; the LLM is reserved for
extraction and human-readable coaching.

### Why sequential agents?

The current graph favors simple state transitions, deterministic progress, and
easy debugging. Resume parsing and JD parsing are independent and could run in
parallel in a future graph, while downstream scoring and generation must wait
for their outputs.

### What is intentionally prototype-scale?

Jobs, queues, and results live in one process. That keeps the résumé project
easy to run, but it means jobs are lost on restart and cannot be shared across
multiple API replicas. A production version would use Redis for job/event state,
an external worker system for durable execution, object storage for documents,
authentication, encryption, rate limits, observability, and retention/deletion
policies for personal data.

## Repository layout

```text
backend/
├── agents/                 # Six bounded workflow stages
├── graph/pipeline.py       # LangGraph topology + thread-safe SSE events
├── models/schemas.py       # Shared state and Pydantic contracts
├── services/skill_scoring.py
├── utils/structured_output.py
├── tests/
├── llm_provider.py
└── main.py                 # FastAPI boundary and background execution

frontend/
├── app/page.tsx            # Input workflow
├── app/analysis/page.tsx   # Live SSE progress
├── app/results/page.tsx    # Explainable result dashboard
└── components/ui/
```

## Concise résumé description

> Built an explainable multi-agent résumé intelligence platform using LangGraph,
> FastAPI, Next.js, and sentence-transformers; orchestrated six contract-validated
> agents, implemented hybrid exact/semantic skill matching with auditable
> weighting, and streamed worker progress through thread-safe SSE.
