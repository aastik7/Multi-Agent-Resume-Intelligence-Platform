"""
Agent 3 — Web Researcher (Tavily Search)
=========================================
Uses Tavily's search API to find real-time job market trends, in-demand skills
for the target role, and relevant industry context to augment the resume analysis.

⚠️  REMINDER: Add your TAVILY_API_KEY to the .env file before running.
    Get it free at: https://tavily.com
"""

import os
import logging
from backend.models.schemas import AgentState

logger = logging.getLogger(__name__)


def run_web_researcher(state: AgentState) -> AgentState:
    """
    Search Tavily for market trends and in-demand skills for the target role.
    Falls back gracefully if Tavily key is not configured.
    """
    logger.info("▶ Agent 3: Web Researcher starting...")

    tavily_key = os.getenv("TAVILY_API_KEY", "")
    parsed_jd = state.get("parsed_jd", {})
    job_title = parsed_jd.get("job_title", "Software Engineer")
    industry = parsed_jd.get("industry", "Technology")

    # ── Graceful fallback if Tavily key is missing ──────────────────────────
    if not tavily_key or tavily_key.startswith("your_tavily"):
        logger.warning(
            "⚠️  TAVILY_API_KEY not set. Skipping web research. "
            "Add your key to .env to enable real-time market insights."
        )
        return {
            **state,
            "research_insights": {
                "market_trends": [
                    "Tavily API key not configured — add TAVILY_API_KEY to .env to enable real-time research.",
                    f"Typical {job_title} roles require strong communication, collaboration, and problem-solving skills.",
                    "Cloud-native development, DevOps practices, and AI/ML integration are consistently in-demand.",
                ],
                "in_demand_skills": parsed_jd.get("required_skills", [])[:5],
                "role_context": f"Market research for {job_title} in {industry} was skipped (Tavily key missing).",
                "sources": [],
            },
            "current_agent": "web_researcher",
            "completed_agents": state.get("completed_agents", []) + ["web_researcher"],
        }

    # ── Live Tavily search ────────────────────────────────────────────────────
    try:
        from tavily import TavilyClient

        client = TavilyClient(api_key=tavily_key)

        queries = [
            f"top in-demand skills for {job_title} 2024 2025",
            f"{job_title} {industry} job market trends hiring requirements",
            f"ATS keywords for {job_title} resume tips",
        ]

        all_results = []
        sources = []

        for query in queries:
            result = client.search(
                query=query,
                max_results=3,
                search_depth="basic",
            )
            for r in result.get("results", []):
                all_results.append(r.get("content", ""))
                sources.append(r.get("url", ""))

        # Summarize findings via LLM
        from langchain_core.messages import HumanMessage, SystemMessage
        from backend.llm_provider import get_llm

        llm = get_llm(temperature=0.3)
        combined_text = "\n\n---\n\n".join(all_results[:6])

        summary_prompt = f"""Based on these web search results about the job market for {job_title}:

{combined_text}

Extract and return a JSON object:
{{
  "market_trends": ["trend1", "trend2", "trend3"],
  "in_demand_skills": ["skill1", "skill2", "skill3", "skill4", "skill5"],
  "role_context": "Brief 2-3 sentence summary of market context for this role"
}}

Return ONLY the JSON, no markdown."""

        response = llm.invoke([
            SystemMessage(content="You are a job market research analyst."),
            HumanMessage(content=summary_prompt),
        ])

        import json
        raw = response.content.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        raw = raw.strip()

        insights = json.loads(raw)
        insights["sources"] = sources[:5]

        logger.info(f"✅ Agent 3: Web research complete. Found {len(insights.get('in_demand_skills', []))} trending skills.")
        return {
            **state,
            "research_insights": insights,
            "current_agent": "web_researcher",
            "completed_agents": state.get("completed_agents", []) + ["web_researcher"],
        }

    except Exception as e:
        logger.error(f"❌ Agent 3 error: {e}")
        return {
            **state,
            "research_insights": {
                "market_trends": ["Web research failed — check Tavily API key and connectivity."],
                "in_demand_skills": [],
                "role_context": "Research unavailable due to an error.",
                "sources": [],
            },
            "current_agent": "web_researcher",
            "completed_agents": state.get("completed_agents", []) + ["web_researcher"],
            "errors": state.get("errors", []) + [f"WebResearcher: {str(e)}"],
        }
