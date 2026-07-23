"""
Agent 5 — ATS-Optimized Resume Generator
==========================================
Takes the candidate's original resume, the parsed JD, skill gap analysis,
and web research insights to generate a fully rewritten, ATS-optimized resume.

Strategy:
  - Incorporates JD keywords naturally into bullet points
  - Rewrites experience bullets using STAR format (Situation, Task, Action, Result)
  - Reorders skills section to highlight matched skills first
  - Adds a tailored professional summary targeting the specific role
"""

import logging
from langchain_core.messages import HumanMessage, SystemMessage
from backend.llm_provider import get_llm
from backend.models.schemas import AgentState

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are an elite ATS resume optimization specialist with 15+ years of 
experience helping candidates land interviews at top companies. You rewrite resumes to:

1. Pass ATS (Applicant Tracking Systems) by naturally weaving in exact keywords from the JD
2. Quantify achievements only when the source resume provides evidence; never invent metrics
3. Use strong action verbs and STAR format for bullet points
4. Structure the resume for maximum impact and scannability
5. Mirror the language and terminology used in the job description
6. Preserve factual integrity: do not add skills, employers, projects, or achievements the candidate did not provide

Output the optimized resume in clean, plain text format with clear section headers.
Do NOT use JSON. Write the actual resume content ready to copy-paste."""


def run_resume_generator(state: AgentState) -> AgentState:
    """Generate an ATS-optimized resume tailored to the target JD."""
    logger.info("▶ Agent 5: Resume Generator starting...")

    parsed_resume = state.get("parsed_resume", {})
    parsed_jd = state.get("parsed_jd", {})
    skill_analysis = state.get("skill_analysis", {})
    research_insights = state.get("research_insights", {})

    # Build a rich context prompt
    user_prompt = f"""Please rewrite and optimize the following resume for the target job.

═══════════════════════════════════════════════════════
TARGET JOB
═══════════════════════════════════════════════════════
Job Title: {parsed_jd.get('job_title', 'Not specified')}
Company: {parsed_jd.get('company', 'Not specified')}
Required Skills: {', '.join(parsed_jd.get('required_skills', []))}
Preferred Skills: {', '.join(parsed_jd.get('preferred_skills', []))}
Key ATS Keywords: {', '.join(parsed_jd.get('ats_keywords', [])[:20])}
Experience Level: {parsed_jd.get('experience_level', 'Not specified')}

═══════════════════════════════════════════════════════
CANDIDATE PROFILE
═══════════════════════════════════════════════════════
Name: {parsed_resume.get('name', '')}
Current Skills: {', '.join(parsed_resume.get('skills', []))}
Matched Skills: {', '.join(skill_analysis.get('matched_skills', []))}
Missing Skills to Address: {', '.join(skill_analysis.get('missing_skills', [])[:5])}
Fit Score: {skill_analysis.get('fit_score', 0)}/100

═══════════════════════════════════════════════════════
ORIGINAL RESUME TEXT
═══════════════════════════════════════════════════════
{state.get('resume_text', '')}

═══════════════════════════════════════════════════════
MARKET INSIGHTS (from Tavily research)
═══════════════════════════════════════════════════════
In-Demand Skills: {', '.join(research_insights.get('in_demand_skills', []))}
Market Context: {research_insights.get('role_context', '')}

═══════════════════════════════════════════════════════
OPTIMIZATION INSTRUCTIONS
═══════════════════════════════════════════════════════
1. Write a compelling 3-4 line professional summary targeting the {parsed_jd.get('job_title', 'role')} position
2. Rewrite experience bullets with strong action-result phrasing; retain metrics only when supported by the original resume
3. List skills in order of relevance to this JD (matched skills first)
4. Use exact JD keyword phrases only when they truthfully describe the candidate's experience
5. Never claim a missing skill, fabricated metric, or experience not present in the source
6. Format cleanly with: CONTACT | SUMMARY | SKILLS | EXPERIENCE | EDUCATION | CERTIFICATIONS"""

    try:
        llm = get_llm(temperature=0.4)
        response = llm.invoke([
            SystemMessage(content=SYSTEM_PROMPT),
            HumanMessage(content=user_prompt),
        ])

        optimized_resume = response.content.strip()
        logger.info("✅ Agent 5: ATS-optimized resume generated successfully.")
        return {
            **state,
            "optimized_resume": optimized_resume,
            "current_agent": "resume_generator",
            "completed_agents": state.get("completed_agents", []) + ["resume_generator"],
        }

    except Exception as e:
        logger.error(f"❌ Agent 5 error: {e}")
        return {
            **state,
            "optimized_resume": f"Resume generation failed: {str(e)}",
            "current_agent": "resume_generator",
            "completed_agents": state.get("completed_agents", []) + ["resume_generator"],
            "errors": state.get("errors", []) + [f"ResumeGenerator: {str(e)}"],
        }
