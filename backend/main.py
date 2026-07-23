"""
FastAPI Application — Multi-Agent Resume Intelligence Platform
==============================================================
Endpoints:
  POST /api/analyze        → Start pipeline, return job_id
  GET  /api/stream/{job_id} → SSE stream of real-time agent events
  GET  /api/results/{job_id} → Fetch final analysis results
  GET  /api/health          → Health check
  GET  /api/provider        → Active LLM provider info
"""

import asyncio
import json
import logging
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import AsyncGenerator

import fitz  # PyMuPDF
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger(__name__)

APP_VERSION = "1.1.0"
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_MB", "5")) * 1024 * 1024
MAX_TEXT_CHARS = int(os.getenv("MAX_TEXT_CHARS", "100000"))
ALLOWED_UPLOAD_SUFFIXES = {".pdf", ".txt"}

# ── In-memory stores (use Redis in production) ────────────────────────────────
event_queues: dict[str, asyncio.Queue] = {}   # job_id → Queue of SSE events
results_store: dict[str, dict] = {}           # job_id → final AgentState

# Thread pool for running the blocking LangGraph pipeline
executor = ThreadPoolExecutor(max_workers=4)

# ── FastAPI app ───────────────────────────────────────────────────────────────
app = FastAPI(
    title="Multi-Agent Resume Intelligence Platform",
    description="LangGraph-powered resume analysis, skill gap detection, and ATS optimization",
    version=APP_VERSION,
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials="*" not in allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Helpers ───────────────────────────────────────────────────────────────────

def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract plain text from a PDF file using PyMuPDF."""
    try:
        with fitz.open(stream=file_bytes, filetype="pdf") as doc:
            return "\n".join(page.get_text() for page in doc).strip()
    except (fitz.FileDataError, RuntimeError, ValueError) as exc:
        raise HTTPException(
            status_code=400,
            detail="The uploaded PDF could not be read.",
        ) from exc


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/api/health")
async def health_check():
    from backend.llm_provider import get_llm_provider_name
    tavily_configured = bool(
        os.getenv("TAVILY_API_KEY") and
        not os.getenv("TAVILY_API_KEY", "").startswith("your_tavily")
    )
    return {
        "status": "healthy",
        "llm_provider": get_llm_provider_name(),
        "tavily_configured": tavily_configured,
        "version": APP_VERSION,
    }


@app.get("/api/provider")
async def get_provider():
    from backend.llm_provider import get_llm_provider_name
    return {"provider": get_llm_provider_name()}


@app.post("/api/analyze", status_code=202)
async def start_analysis(
    job_description: str = Form(...),
    resume_text: str = Form(default=""),
    resume_file: UploadFile | None = File(default=None),
):
    """
    Start the multi-agent analysis pipeline.
    Accepts either raw resume_text OR a PDF file upload.
    Returns a job_id to poll via SSE.
    """
    # ── Get resume content ────────────────────────────────────────────────────
    final_resume_text = resume_text.strip()

    if resume_file and resume_file.filename:
        suffix = Path(resume_file.filename).suffix.lower()
        if suffix not in ALLOWED_UPLOAD_SUFFIXES:
            raise HTTPException(
                status_code=415,
                detail="Only PDF and plain-text resume files are supported.",
            )
        file_bytes = await resume_file.read()
        if len(file_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"Resume files must be {MAX_UPLOAD_BYTES // (1024 * 1024)} MB or smaller.",
            )
        if suffix == ".pdf":
            final_resume_text = extract_text_from_pdf(file_bytes)
        else:
            final_resume_text = file_bytes.decode("utf-8", errors="replace")

    final_resume_text = final_resume_text.strip()
    if not final_resume_text:
        raise HTTPException(
            status_code=400,
            detail="Please provide either resume_text or upload a resume file.",
        )

    if not job_description.strip():
        raise HTTPException(
            status_code=400,
            detail="job_description is required.",
        )

    if len(final_resume_text) > MAX_TEXT_CHARS:
        raise HTTPException(
            status_code=413,
            detail=f"Resume text must be {MAX_TEXT_CHARS:,} characters or fewer.",
        )

    cleaned_job_description = job_description.strip()
    if len(cleaned_job_description) > MAX_TEXT_CHARS:
        raise HTTPException(
            status_code=413,
            detail=f"Job description must be {MAX_TEXT_CHARS:,} characters or fewer.",
        )

    # ── Create job ────────────────────────────────────────────────────────────
    job_id = str(uuid.uuid4())
    event_queues[job_id] = asyncio.Queue()

    logger.info(f"📋 New analysis job: {job_id}")

    # ── Run pipeline in background thread (non-blocking) ─────────────────────
    from backend.graph.pipeline import run_pipeline_sync

    loop = asyncio.get_running_loop()
    loop.run_in_executor(
        executor,
        run_pipeline_sync,
        job_id,
        final_resume_text,
        cleaned_job_description,
        event_queues,
        results_store,
        loop,
    )

    return {
        "job_id": job_id,
        "message": "Analysis started! Connect to /api/stream/{job_id} for live updates.",
    }


@app.get("/api/stream/{job_id}")
async def stream_events(job_id: str):
    """
    SSE endpoint that streams real-time agent progress events.
    Each event is JSON with: event, agent, label, message, icon.
    """
    if job_id not in event_queues:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' not found.")

    async def event_generator() -> AsyncGenerator[str, None]:
        queue = event_queues[job_id]

        # Send initial connection event
        yield f"data: {json.dumps({'event': 'connected', 'agent': 'pipeline', 'label': 'Connected', 'message': 'Pipeline connected — analysis starting...', 'icon': '🔗'})}\n\n"

        while True:
            try:
                # Wait up to 30s for next event
                event = await asyncio.wait_for(queue.get(), timeout=30.0)
                yield f"data: {json.dumps(event)}\n\n"

                # Stop streaming when pipeline is done or errored
                if event.get("event") in ("pipeline_done", "error"):
                    break

            except asyncio.TimeoutError:
                # Keep-alive ping
                yield f"data: {json.dumps({'event': 'ping', 'agent': 'system', 'label': 'Ping', 'message': 'Still processing...', 'icon': '⏳'})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@app.get("/api/results/{job_id}")
async def get_results(job_id: str):
    """Return final analysis results once the pipeline is complete."""
    if job_id not in results_store:
        raise HTTPException(
            status_code=404,
            detail=f"Results for job '{job_id}' not found. Pipeline may still be running.",
        )

    state = results_store[job_id]
    return {
        "job_id": job_id,
        "parsed_resume": state.get("parsed_resume", {}),
        "parsed_jd": state.get("parsed_jd", {}),
        "research_insights": state.get("research_insights", {}),
        "skill_analysis": state.get("skill_analysis", {}),
        "optimized_resume": state.get("optimized_resume", ""),
        "cover_letter": state.get("cover_letter", ""),
        "completed_agents": state.get("completed_agents", []),
        "errors": state.get("errors", []),
    }


# ── Dev server ────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
