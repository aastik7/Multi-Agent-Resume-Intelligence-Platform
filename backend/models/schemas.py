"""
Pydantic schemas and LangGraph state definitions for the
Multi-Agent Resume Intelligence Platform.
"""

from typing import Any, Optional
from pydantic import BaseModel, Field
from typing_extensions import TypedDict


# ---------------------------------------------------------------------------
# LangGraph shared agent state
# ---------------------------------------------------------------------------

class AgentState(TypedDict):
    """Shared state passed through every node in the LangGraph pipeline."""

    # ── Inputs ──────────────────────────────────────────────────────────────
    resume_text: str
    job_description: str
    job_id: str

    # ── Agent outputs ────────────────────────────────────────────────────────
    parsed_resume: dict           # ResumeParser output
    parsed_jd: dict               # JDAnalyzer output
    research_insights: dict       # WebResearcher output (Tavily)
    skill_analysis: dict          # SkillGapAnalyzer output
    optimized_resume: str         # ResumeGenerator output
    cover_letter: str             # CoverLetterGenerator output

    # ── Pipeline metadata ────────────────────────────────────────────────────
    current_agent: str
    completed_agents: list[str]
    errors: list[str]


# ---------------------------------------------------------------------------
# REST API request / response models
# ---------------------------------------------------------------------------

class AnalyzeRequest(BaseModel):
    resume_text: str = Field(..., description="Raw text of the candidate's resume")
    job_description: str = Field(..., description="Full job description text")


class AnalyzeResponse(BaseModel):
    job_id: str = Field(..., description="Unique ID for this analysis run")
    message: str = "Analysis started. Connect to /api/stream/{job_id} for live updates."


# ---------------------------------------------------------------------------
# Structured outputs from individual agents
# ---------------------------------------------------------------------------

class ParsedResume(BaseModel):
    name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    summary: str = ""
    skills: list[str] = Field(default_factory=list)
    experience: list[dict] = Field(default_factory=list)   # [{title, company, duration, bullets}]
    education: list[dict] = Field(default_factory=list)    # [{degree, institution, year}]
    certifications: list[str] = Field(default_factory=list)


class ParsedJD(BaseModel):
    job_title: str = ""
    company: str = ""
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    responsibilities: list[str] = Field(default_factory=list)
    ats_keywords: list[str] = Field(default_factory=list)
    experience_level: str = ""
    industry: str = ""


class ResearchInsights(BaseModel):
    market_trends: list[str] = Field(default_factory=list)
    in_demand_skills: list[str] = Field(default_factory=list)
    role_context: str = ""
    sources: list[str] = Field(default_factory=list)


class SkillAnalysis(BaseModel):
    fit_score: float = Field(..., ge=0, le=100)
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    partial_matches: list[dict] = Field(default_factory=list)  # includes exact/semantic method
    alignment_insights: list[str] = Field(default_factory=list)
    score_breakdown: dict = Field(default_factory=dict)
    semantic_threshold: float = Field(default=0.55, ge=0, le=1)


# ---------------------------------------------------------------------------
# Final consolidated results
# ---------------------------------------------------------------------------

class AnalysisResults(BaseModel):
    job_id: str
    parsed_resume: Optional[dict] = None
    parsed_jd: Optional[dict] = None
    research_insights: Optional[dict] = None
    skill_analysis: Optional[dict] = None
    optimized_resume: Optional[str] = None
    cover_letter: Optional[str] = None
    errors: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# SSE event model
# ---------------------------------------------------------------------------

class SSEEvent(BaseModel):
    event: str          # "agent_start" | "agent_done" | "pipeline_done" | "error"
    agent: str          # agent name
    message: str        # human-readable status
    data: Any = None    # optional payload
