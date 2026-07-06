"""
Agent 6 — Cover Letter Generator
==================================
Generates a personalized, ATS-optimized cover letter that:
  - Addresses the specific role and company
  - Highlights matched skills with concrete examples from the resume
  - Acknowledges any skill gaps positively (showing learning mindset)
  - Incorporates Tavily research insights about the company/role
  - Uses a professional 3-paragraph structure
"""

import logging
from langchain_core.messages import HumanMessage, SystemMessage
from backend.llm_provider import get_llm
from backend.models.schemas import AgentState

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are a professional career coach and expert cover letter writer.
Write compelling, personalized cover letters that:
1. Hook the reader in the opening line with a specific, enthusiastic statement
2. Connect the candidate's TOP 3 relevant achievements directly to the JD requirements  
3. Show genuine knowledge of the company/role using the research context provided
4. Address any skill gaps as exciting learning opportunities
5. Close with confidence and a clear call to action

Style: Professional yet personable. Not generic. Every sentence should add value.
Length: 3 solid paragraphs + closing. Around 300-350 words total.
Output: Plain text only, ready to send. No JSON, no markdown headers."""


def run_cover_letter_generator(state: AgentState) -> AgentState:
    """Generate a tailored, ATS-optimized cover letter."""
    logger.info("▶ Agent 6: Cover Letter Generator starting...")

    parsed_resume = state.get("parsed_resume", {})
    parsed_jd = state.get("parsed_jd", {})
    skill_analysis = state.get("skill_analysis", {})
    research_insights = state.get("research_insights", {})

    user_prompt = f"""Write a cover letter for this candidate applying to this specific role.

═══════════════════════════════════════════════════════
CANDIDATE INFORMATION
═══════════════════════════════════════════════════════
Name: {parsed_resume.get('name', 'Candidate')}
Email: {parsed_resume.get('email', '')}
Current Skills: {', '.join(parsed_resume.get('skills', [])[:15])}
Key Experience:
{chr(10).join([
    f"- {exp.get('title', '')} at {exp.get('company', '')} ({exp.get('duration', '')})"
    for exp in parsed_resume.get('experience', [])[:3]
])}
Summary: {parsed_resume.get('summary', '')}

═══════════════════════════════════════════════════════
TARGET ROLE
═══════════════════════════════════════════════════════
Job Title: {parsed_jd.get('job_title', 'Not specified')}
Company: {parsed_jd.get('company', 'the company')}
Key Requirements: {', '.join(parsed_jd.get('required_skills', [])[:10])}
Key Responsibilities: {'; '.join(parsed_jd.get('responsibilities', [])[:3])}
Industry: {parsed_jd.get('industry', '')}

═══════════════════════════════════════════════════════
STRENGTH HIGHLIGHTS
═══════════════════════════════════════════════════════
Matched Skills: {', '.join(skill_analysis.get('matched_skills', [])[:10])}
Fit Score: {skill_analysis.get('fit_score', 0)}/100
Alignment Insights: {'; '.join(skill_analysis.get('alignment_insights', [])[:2])}

═══════════════════════════════════════════════════════
COMPANY/MARKET CONTEXT (from research)
═══════════════════════════════════════════════════════
{research_insights.get('role_context', 'A dynamic company in the technology sector.')}
Market Trends: {', '.join(research_insights.get('market_trends', [])[:3])}

Write the cover letter now. Use today's date. Address it to "Hiring Manager" if no contact is known."""

    try:
        llm = get_llm(temperature=0.6)  # Higher temp for more natural writing
        response = llm.invoke([
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(content=user_prompt),
        ])

        cover_letter = response.content.strip()
        logger.info("✅ Agent 6: Cover letter generated successfully.")
        return {
            **state,
            "cover_letter": cover_letter,
            "current_agent": "cover_letter_generator",
            "completed_agents": state.get("completed_agents", []) + ["cover_letter_generator"],
        }

    except Exception as e:
        logger.error(f"❌ Agent 6 error: {e}")
        return {
            **state,
            "cover_letter": f"Cover letter generation failed: {str(e)}",
            "current_agent": "cover_letter_generator",
            "completed_agents": state.get("completed_agents", []) + ["cover_letter_generator"],
            "errors": state.get("errors", []) + [f"CoverLetterGenerator: {str(e)}"],
        }
