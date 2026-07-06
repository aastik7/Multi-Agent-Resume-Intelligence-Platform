"""
Agent 4 — Skill Gap Analyzer
==============================
Uses sentence-transformers (all-MiniLM-L6-v2) to embed candidate skills and
JD requirements, then computes cosine similarity to:
  - Identify matched skills (similarity >= threshold)
  - Identify missing skills (no close match found)
  - Compute an overall fit score (0–100)
  - Generate alignment insights via LLM
"""

import logging
import json
from typing import List, Tuple
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity
from sentence_transformers import SentenceTransformer
from langchain_core.messages import HumanMessage, SystemMessage
from backend.llm_provider import get_llm
from backend.models.schemas import AgentState

logger = logging.getLogger(__name__)

# Load once at module level to avoid repeated downloads
_model: SentenceTransformer = None


def _get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        logger.info("Loading sentence-transformers model (all-MiniLM-L6-v2)...")
        _model = SentenceTransformer("all-MiniLM-L6-v2")
    return _model


def _compute_skill_similarity(
    candidate_skills: List[str],
    jd_skills: List[str],
    threshold: float = 0.55,
) -> Tuple[List[str], List[str], List[dict]]:
    """
    Compute cosine similarity between candidate and JD skill embeddings.

    Returns:
        matched_skills:  JD skills the candidate clearly has
        missing_skills:  JD skills with no close candidate match
        partial_matches: list of {candidate_skill, jd_skill, score}
    """
    if not candidate_skills or not jd_skills:
        return [], jd_skills, []

    model = _get_model()

    candidate_embeddings = model.encode(candidate_skills, convert_to_numpy=True)
    jd_embeddings = model.encode(jd_skills, convert_to_numpy=True)

    # Shape: (len(jd_skills), len(candidate_skills))
    sim_matrix = cosine_similarity(jd_embeddings, candidate_embeddings)

    matched_skills = []
    missing_skills = []
    partial_matches = []

    for jd_idx, jd_skill in enumerate(jd_skills):
        best_candidate_idx = int(np.argmax(sim_matrix[jd_idx]))
        best_score = float(sim_matrix[jd_idx][best_candidate_idx])
        best_candidate_skill = candidate_skills[best_candidate_idx]

        if best_score >= threshold:
            matched_skills.append(jd_skill)
            partial_matches.append({
                "jd_skill": jd_skill,
                "candidate_skill": best_candidate_skill,
                "score": round(best_score, 3),
            })
        else:
            missing_skills.append(jd_skill)

    return matched_skills, missing_skills, partial_matches


def run_skill_gap_analyzer(state: AgentState) -> AgentState:
    """
    Compute semantic skill gap between the candidate's resume and the JD.
    Outputs fit score (0-100), matched skills, missing skills, and LLM insights.
    """
    logger.info("▶ Agent 4: Skill Gap Analyzer starting...")

    parsed_resume = state.get("parsed_resume", {})
    parsed_jd = state.get("parsed_jd", {})
    research_insights = state.get("research_insights", {})

    candidate_skills: List[str] = parsed_resume.get("skills", [])
    required_skills: List[str] = parsed_jd.get("required_skills", [])
    preferred_skills: List[str] = parsed_jd.get("preferred_skills", [])
    all_jd_skills = list(dict.fromkeys(required_skills + preferred_skills))  # deduplicate, preserve order

    try:
        matched, missing, partial = _compute_skill_similarity(
            candidate_skills, all_jd_skills
        )

        # Fit score: weighted (required skills count double)
        required_matched = [s for s in matched if s in required_skills]
        preferred_matched = [s for s in matched if s in preferred_skills]

        required_total = max(len(required_skills), 1)
        preferred_total = max(len(preferred_skills), 1)

        required_score = (len(required_matched) / required_total) * 70   # 70% weight
        preferred_score = (len(preferred_matched) / preferred_total) * 30  # 30% weight
        fit_score = min(round(required_score + preferred_score, 1), 100.0)

        # Generate human-readable alignment insights via LLM
        llm = get_llm(temperature=0.4)
        insight_prompt = f"""Given this candidate's profile and job requirements, generate 3-5 specific 
actionable alignment insights as a JSON array of strings:

Candidate Skills: {candidate_skills}
Required Skills (matched): {required_matched}
Missing Required Skills: {[s for s in missing if s in required_skills]}
Preferred Skills (matched): {preferred_matched}
In-Demand Market Skills: {research_insights.get("in_demand_skills", [])}
Fit Score: {fit_score}/100

Return ONLY a JSON array like: ["insight 1", "insight 2", "insight 3"]
Be specific, actionable, and encouraging. Mention exact skill names."""

        response = llm.invoke([
            SystemMessage(content="You are a career coach specializing in ATS optimization."),
            HumanMessage(content=insight_prompt),
        ])

        raw = response.content.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        insights = json.loads(raw.strip())

        skill_analysis = {
            "fit_score": fit_score,
            "matched_skills": matched,
            "missing_skills": [s for s in missing if s in required_skills],  # Only required misses shown prominently
            "missing_preferred": [s for s in missing if s in preferred_skills],
            "partial_matches": partial,
            "alignment_insights": insights,
        }

        logger.info(f"✅ Agent 4: Skill analysis complete. Fit score: {fit_score}/100")
        return {
            **state,
            "skill_analysis": skill_analysis,
            "current_agent": "skill_gap_analyzer",
            "completed_agents": state.get("completed_agents", []) + ["skill_gap_analyzer"],
        }

    except Exception as e:
        logger.error(f"❌ Agent 4 error: {e}")
        return {
            **state,
            "skill_analysis": {
                "fit_score": 0,
                "matched_skills": [],
                "missing_skills": [],
                "alignment_insights": [],
            },
            "current_agent": "skill_gap_analyzer",
            "completed_agents": state.get("completed_agents", []) + ["skill_gap_analyzer"],
            "errors": state.get("errors", []) + [f"SkillGapAnalyzer: {str(e)}"],
        }
