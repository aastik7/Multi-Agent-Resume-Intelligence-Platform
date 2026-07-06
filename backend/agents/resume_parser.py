"""
Agent 1 — Resume Parser
========================
Extracts structured data (name, contact, skills, experience, education,
certifications) from a raw resume string using the configured LLM.
"""

import json
import logging
from langchain_core.messages import HumanMessage, SystemMessage
from backend.llm_provider import get_llm
from backend.models.schemas import AgentState

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are an expert resume parser. Extract structured information 
from the provided resume text and return it as valid JSON.

Return ONLY a JSON object with this exact structure (no markdown, no explanation):
{
  "name": "Full Name",
  "email": "email@example.com",
  "phone": "+1-234-567-8900",
  "location": "City, State/Country",
  "summary": "Professional summary or objective",
  "skills": ["skill1", "skill2", "skill3"],
  "experience": [
    {
      "title": "Job Title",
      "company": "Company Name",
      "duration": "Jan 2022 - Present",
      "bullets": ["Achievement 1", "Achievement 2"]
    }
  ],
  "education": [
    {
      "degree": "Bachelor of Science in Computer Science",
      "institution": "University Name",
      "year": "2021"
    }
  ],
  "certifications": ["AWS Certified", "Google Cloud Professional"]
}

If any field is not found, use an empty string or empty array.
Extract ALL skills mentioned anywhere in the resume, including technical tools, 
programming languages, frameworks, methodologies, and soft skills."""


def run_resume_parser(state: AgentState) -> AgentState:
    """Parse raw resume text into structured JSON using LLM."""
    logger.info("▶ Agent 1: Resume Parser starting...")

    llm = get_llm(temperature=0.1)
    messages = [
        SystemMessage(content=SYSTEM_PROMPT),
        HumanMessage(content=f"Parse this resume:\n\n{state['resume_text']}"),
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
        logger.info("✅ Agent 1: Resume parsed successfully.")
        return {
            **state,
            "parsed_resume": parsed,
            "current_agent": "resume_parser",
            "completed_agents": state.get("completed_agents", []) + ["resume_parser"],
        }

    except Exception as e:
        logger.error(f"❌ Agent 1 error: {e}")
        return {
            **state,
            "parsed_resume": {"skills": [], "experience": [], "education": []},
            "current_agent": "resume_parser",
            "completed_agents": state.get("completed_agents", []) + ["resume_parser"],
            "errors": state.get("errors", []) + [f"ResumeParser: {str(e)}"],
        }
