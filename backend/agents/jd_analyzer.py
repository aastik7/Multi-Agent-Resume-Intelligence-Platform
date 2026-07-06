"""
Agent 2 — JD Analyzer
======================
Parses a job description to extract required skills, preferred skills,
ATS keywords, responsibilities, and role metadata using the configured LLM.
"""

import json
import logging
from langchain_core.messages import HumanMessage, SystemMessage
from backend.llm_provider import get_llm
from backend.models.schemas import AgentState

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are an expert ATS (Applicant Tracking System) specialist and job 
description analyst. Extract structured information from the provided job description 
and return it as valid JSON.

Return ONLY a JSON object with this exact structure (no markdown, no explanation):
{
  "job_title": "Software Engineer",
  "company": "Tech Corp",
  "required_skills": ["Python", "FastAPI", "PostgreSQL"],
  "preferred_skills": ["Kubernetes", "GraphQL"],
  "responsibilities": [
    "Design and implement scalable APIs",
    "Collaborate with cross-functional teams"
  ],
  "ats_keywords": ["microservices", "agile", "CI/CD", "REST API"],
  "experience_level": "Mid-level (3-5 years)",
  "industry": "Software / Technology"
}

Rules:
- required_skills: MUST-HAVE technical skills explicitly stated as required
- preferred_skills: Nice-to-have skills (bonus, plus, preferred)
- ats_keywords: All important buzzwords, action verbs, and domain terms that an 
  ATS system would scan for, including both technical and soft skills
- Extract as many relevant keywords as possible from the full JD text"""


def run_jd_analyzer(state: AgentState) -> AgentState:
    """Parse job description into structured JSON using LLM."""
    logger.info("▶ Agent 2: JD Analyzer starting...")

    llm = get_llm(temperature=0.1)
    messages = [
        SystemMessage(content=SYSTEM_PROMPT),
        HumanMessage(content=f"Analyze this job description:\n\n{state['job_description']}"),
    ]

    try:
        response = llm.invoke(messages)
        raw = response.content.strip()

        # Strip markdown code fences if present
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        raw = raw.strip()

        parsed = json.loads(raw)
        logger.info("✅ Agent 2: JD analyzed successfully.")
        return {
            **state,
            "parsed_jd": parsed,
            "current_agent": "jd_analyzer",
            "completed_agents": state.get("completed_agents", []) + ["jd_analyzer"],
        }

    except Exception as e:
        logger.error(f"❌ Agent 2 error: {e}")
        return {
            **state,
            "parsed_jd": {
                "required_skills": [],
                "preferred_skills": [],
                "ats_keywords": [],
            },
            "current_agent": "jd_analyzer",
            "completed_agents": state.get("completed_agents", []) + ["jd_analyzer"],
            "errors": state.get("errors", []) + [f"JDAnalyzer: {str(e)}"],
        }
