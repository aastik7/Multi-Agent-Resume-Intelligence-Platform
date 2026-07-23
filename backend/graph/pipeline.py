"""
LangGraph Pipeline
==================
Defines the sequential StateGraph that orchestrates all 6 agents:

  resume_parser → jd_analyzer → web_researcher →
  skill_gap_analyzer → resume_generator → cover_letter_generator → END

Each node reads from and writes to the shared AgentState TypedDict.
An event queue is injected into the state for SSE streaming.
"""

import asyncio
import logging
from typing import Callable
from langgraph.graph import StateGraph, END

from backend.models.schemas import AgentState
from backend.agents.resume_parser import run_resume_parser
from backend.agents.jd_analyzer import run_jd_analyzer
from backend.agents.web_researcher import run_web_researcher
from backend.agents.skill_gap_analyzer import run_skill_gap_analyzer
from backend.agents.resume_generator import run_resume_generator
from backend.agents.cover_letter_generator import run_cover_letter_generator

logger = logging.getLogger(__name__)

# ── Agent display metadata ───────────────────────────────────────────────────
AGENT_META = {
    "resume_parser": {
        "label": "Resume Parser",
        "description": "Extracting skills, experience, and education from your resume...",
        "icon": "📄",
    },
    "jd_analyzer": {
        "label": "JD Analyzer",
        "description": "Parsing job requirements and extracting ATS keywords...",
        "icon": "🔍",
    },
    "web_researcher": {
        "label": "Web Researcher",
        "description": "Searching Tavily for real-time market trends and in-demand skills...",
        "icon": "🌐",
    },
    "skill_gap_analyzer": {
        "label": "Skill Gap Analyzer",
        "description": "Computing explainable exact and semantic skill alignment...",
        "icon": "📊",
    },
    "resume_generator": {
        "label": "Resume Generator",
        "description": "Rewriting your resume with ATS-optimized language and STAR bullets...",
        "icon": "✍️",
    },
    "cover_letter_generator": {
        "label": "Cover Letter Generator",
        "description": "Crafting a personalized, tailored cover letter...",
        "icon": "📝",
    },
}


def _emit_event(
    event_loop: asyncio.AbstractEventLoop,
    queue: asyncio.Queue | None,
    event: dict,
) -> None:
    """
    Safely bridge a worker thread to the FastAPI event loop.

    asyncio.Queue is not thread-safe, so worker nodes schedule queue writes on
    the loop that owns the queue instead of mutating it directly.
    """
    if queue is None or event_loop.is_closed():
        return
    event_loop.call_soon_threadsafe(queue.put_nowait, event)


def _make_node_with_events(
    agent_key: str,
    agent_fn: Callable,
    event_queues: dict,
    event_loop: asyncio.AbstractEventLoop,
) -> Callable:
    """
    Wrap an agent function to emit SSE events before/after execution.
    event_queues is a dict keyed by job_id → asyncio.Queue.
    """

    def node(state: AgentState) -> AgentState:
        job_id = state.get("job_id", "")
        queue = event_queues.get(job_id)
        meta = AGENT_META.get(agent_key, {})

        # Emit "agent_start" event
        if queue is not None:
            _emit_event(event_loop, queue, {
                "event": "agent_start",
                "agent": agent_key,
                "label": meta.get("label", agent_key),
                "message": meta.get("description", f"Running {agent_key}..."),
                "icon": meta.get("icon", "⚙️"),
            })

        # Run the actual agent
        result = agent_fn(state)

        # Emit "agent_done" event
        if queue is not None:
            _emit_event(event_loop, queue, {
                "event": "agent_done",
                "agent": agent_key,
                "label": meta.get("label", agent_key),
                "message": f"{meta.get('label', agent_key)} complete ✓",
                "icon": meta.get("icon", "✅"),
            })

        return result

    node.__name__ = agent_key
    return node


def build_pipeline(
    event_queues: dict,
    event_loop: asyncio.AbstractEventLoop,
) -> StateGraph:
    """
    Build and compile the LangGraph StateGraph pipeline.

    Args:
        event_queues: dict mapping job_id → asyncio.Queue for SSE streaming
    """
    graph = StateGraph(AgentState)

    # ── Register agent nodes ─────────────────────────────────────────────────
    graph.add_node(
        "resume_parser",
        _make_node_with_events(
            "resume_parser", run_resume_parser, event_queues, event_loop
        ),
    )
    graph.add_node(
        "jd_analyzer",
        _make_node_with_events(
            "jd_analyzer", run_jd_analyzer, event_queues, event_loop
        ),
    )
    graph.add_node(
        "web_researcher",
        _make_node_with_events(
            "web_researcher", run_web_researcher, event_queues, event_loop
        ),
    )
    graph.add_node(
        "skill_gap_analyzer",
        _make_node_with_events(
            "skill_gap_analyzer",
            run_skill_gap_analyzer,
            event_queues,
            event_loop,
        ),
    )
    graph.add_node(
        "resume_generator",
        _make_node_with_events(
            "resume_generator", run_resume_generator, event_queues, event_loop
        ),
    )
    graph.add_node(
        "cover_letter_generator",
        _make_node_with_events(
            "cover_letter_generator",
            run_cover_letter_generator,
            event_queues,
            event_loop,
        ),
    )

    # ── Sequential edges ─────────────────────────────────────────────────────
    graph.set_entry_point("resume_parser")
    graph.add_edge("resume_parser", "jd_analyzer")
    graph.add_edge("jd_analyzer", "web_researcher")
    graph.add_edge("web_researcher", "skill_gap_analyzer")
    graph.add_edge("skill_gap_analyzer", "resume_generator")
    graph.add_edge("resume_generator", "cover_letter_generator")
    graph.add_edge("cover_letter_generator", END)

    return graph.compile()


def run_pipeline_sync(
    job_id: str,
    resume_text: str,
    job_description: str,
    event_queues: dict,
    results_store: dict,
    event_loop: asyncio.AbstractEventLoop,
) -> None:
    """
    Run the full agent pipeline synchronously (called from a background thread).
    Stores final state in results_store[job_id] when done.
    """
    logger.info(f"🚀 Pipeline starting for job_id={job_id}")

    pipeline = build_pipeline(event_queues, event_loop)

    initial_state: AgentState = {
        "resume_text": resume_text,
        "job_description": job_description,
        "job_id": job_id,
        "parsed_resume": {},
        "parsed_jd": {},
        "research_insights": {},
        "skill_analysis": {},
        "optimized_resume": "",
        "cover_letter": "",
        "current_agent": "",
        "completed_agents": [],
        "errors": [],
    }

    try:
        final_state = pipeline.invoke(initial_state)
        results_store[job_id] = final_state

        # Signal pipeline completion
        queue = event_queues.get(job_id)
        if queue is not None:
            _emit_event(event_loop, queue, {
                "event": "pipeline_done",
                "agent": "pipeline",
                "label": "Analysis Complete",
                "message": "All agents finished. Your results are ready! 🎉",
                "icon": "🎉",
            })

        logger.info(f"✅ Pipeline complete for job_id={job_id}")

    except Exception as e:
        logger.error(f"❌ Pipeline error for job_id={job_id}: {e}")
        results_store[job_id] = {**initial_state, "errors": [str(e)]}
        queue = event_queues.get(job_id)
        if queue is not None:
            _emit_event(event_loop, queue, {
                "event": "error",
                "agent": "pipeline",
                "label": "Pipeline Error",
                "message": f"Pipeline failed: {str(e)}",
                "icon": "❌",
            })
