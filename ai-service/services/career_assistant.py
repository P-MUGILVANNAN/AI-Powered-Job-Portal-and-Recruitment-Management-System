from typing import Any
from schemas.ai_schemas import CareerRecommendRequest
from preprocessing.skill_taxonomy import normalize_skill_list


def generate_career_response(req: CareerRecommendRequest) -> dict[str, Any]:
    q = req.query.lower()
    skills = normalize_skill_list(req.candidate_skills)
    skills_str = ", ".join(skills[:6]) if skills else "your current skillset"

    if any(k in q for k in ("resume", "cv", "ats", "improve")):
        reply = (
            f"Based on your profile ({skills_str}), here are actionable ways to strengthen your resume:\n"
            "1. Lead bullet points with action verbs (Built, Architected, Reduced, Automated) and include measurable outcomes.\n"
            "2. Ensure your top technical skills appear in both a dedicated Skills section and your Experience bullets.\n"
            "3. Run our AI Resume Analyzer in General or Job-Specific mode to inspect section structure and keyword alignment."
        )
        if req.resume_score is not None:
            reply += f"\nYour latest resume quality score is {req.resume_score}/100."
        actions = [
            {"label": "Open AI Resume Analysis", "route": "/candidate/resume-analysis"},
            {"label": "Manage My Resumes", "route": "/candidate/resumes"},
        ]
    elif any(k in q for k in ("interview", "prepare", "question", "star")):
        roles = ", ".join(req.preferred_roles) if req.preferred_roles else "your target role"
        reply = (
            f"Interview preparation tips for {roles}:\n"
            "1. Prepare 3-4 STAR (Situation, Task, Action, Result) stories highlighting projects using "
            f"{skills_str}.\n"
            "2. Review core fundamentals, system trade-offs, and debugging scenarios.\n"
            "3. Check your upcoming interview schedule and confirm attendance in the Interviews tab."
        )
        actions = [
            {"label": "View My Interviews", "route": "/candidate/interviews"},
            {"label": "Run Skill Gap Analysis", "route": "/candidate/skill-gap"},
        ]
    elif any(k in q for k in ("skill", "learn", "gap", "roadmap", "course")):
        reply = (
            f"With {req.experience_years} years of experience and skills in {skills_str}, "
            "you can generate a prioritized High/Medium/Low learning roadmap tailored to any job role using the Skill Gap Analysis tool."
        )
        actions = [
            {"label": "Open Skill Gap Analysis", "route": "/candidate/skill-gap"},
            {"label": "Take Assessments", "route": "/candidate/assessments"},
        ]
    elif any(k in q for k in ("application", "status", "track", "applied")):
        reply = (
            f"You currently have {req.recent_applications_count} tracked application(s). "
            "You can view real-time status timelines (Submitted -> Shortlisted -> Assessment -> Interview -> Offer) in My Applications."
        )
        actions = [
            {"label": "Track My Applications", "route": "/candidate/applications"},
            {"label": "Browse More Jobs", "route": "/candidate/browse-jobs"},
        ]
    elif any(k in q for k in ("job", "recommend", "match", "career", "role")):
        reply = (
            f"Our AI Job Recommendation engine matches your skills ({skills_str}) and preferences against active, approved vacancies "
            "using weighted skill overlap + semantic similarity. Visit Recommended Jobs to see your personalized match percentages."
        )
        actions = [
            {"label": "View Recommended Jobs", "route": "/candidate/recommended-jobs"},
            {"label": "Update Profile Preferences", "route": "/candidate/profile"},
        ]
    else:
        reply = (
            "I'm your TalentSphere AI Career Assistant. I can help you with:\n"
            "- Personalized job discovery & match explanations\n"
            "- Resume improvement & ATS readiness tips\n"
            "- Skill-gap roadmaps & interview preparation\n"
            "- Tracking your applications and assessments"
        )
        actions = [
            {"label": "Recommended Jobs", "route": "/candidate/recommended-jobs"},
            {"label": "AI Resume Analysis", "route": "/candidate/resume-analysis"},
        ]

    return {
        "reply": reply,
        "suggested_actions": actions,
        "suggested_questions": [
            "How can I improve my resume score?",
            "What skills should I learn next?",
            "How do I prepare for technical interviews?",
            "Where can I track my applications?",
        ],
    }
