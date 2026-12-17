from typing import Any
from preprocessing.skill_taxonomy import (
    normalize_skill_list,
    LEARNING_RESOURCE_CATALOG,
)
from schemas.ai_schemas import SkillGapRequest


def compute_skill_gap(req: SkillGapRequest) -> dict[str, Any]:
    cand_tech = normalize_skill_list(req.candidate_skills)
    cand_soft = normalize_skill_list(req.candidate_soft_skills)
    cand_tech_lower = {s.lower() for s in cand_tech}
    cand_soft_lower = {s.lower() for s in cand_soft}

    target_req = normalize_skill_list(req.required_skills)
    target_pref = normalize_skill_list(req.preferred_skills)

    existing_skills = [s for s in target_req + target_pref if s.lower() in cand_tech_lower]
    existing_skills = list(dict.fromkeys(existing_skills))

    missing_required = [s for s in target_req if s.lower() not in cand_tech_lower]
    missing_preferred = [s for s in target_pref if s.lower() not in cand_tech_lower and s not in missing_required]

    expected_soft = ["Communication", "Problem Solving", "Teamwork"]
    missing_soft = [s for s in expected_soft if s.lower() not in cand_soft_lower]

    roadmap: list[dict[str, Any]] = []

    for skill in missing_required[:6]:
        catalog = LEARNING_RESOURCE_CATALOG.get(skill, {})
        roadmap.append(
            {
                "priority": "high",
                "skill": skill,
                "reason": f"Core required skill for {req.target_role} not currently listed on your profile.",
                "practice_topics": catalog.get(
                    "practiceTopics",
                    [f"{skill} fundamentals", f"{skill} real-world problem solving", f"{skill} best practices"],
                ),
                "project_ideas": catalog.get(
                    "projectIdeas",
                    [f"Build a portfolio project demonstrating {skill} for {req.target_role}"],
                ),
                "learning_resources": catalog.get(
                    "resources",
                    [
                        {
                            "title": f"{skill} Official Documentation & Guides",
                            "url": f"https://www.google.com/search?q={skill.replace(' ', '+')}+official+documentation",
                            "type": "documentation",
                        }
                    ],
                ),
            }
        )

    for skill in missing_preferred[:4]:
        catalog = LEARNING_RESOURCE_CATALOG.get(skill, {})
        roadmap.append(
            {
                "priority": "medium",
                "skill": skill,
                "reason": f"Preferred skill that increases competitiveness for {req.target_role}.",
                "practice_topics": catalog.get("practiceTopics", [f"Applied {skill} workflows"]),
                "project_ideas": catalog.get("projectIdeas", [f"Integrate {skill} into an existing project"]),
                "learning_resources": catalog.get(
                    "resources",
                    [{"title": f"Learn {skill}", "url": "", "type": "course"}],
                ),
            }
        )

    for soft in missing_soft[:2]:
        roadmap.append(
            {
                "priority": "low",
                "skill": soft,
                "reason": "Important workplace competency across collaborative engineering and business teams.",
                "practice_topics": ["Structured STAR storytelling", "Cross-functional collaboration"],
                "project_ideas": ["Lead a team code review or present a technical walkthrough"],
                "learning_resources": [],
            }
        )

    interview_topics = [
        f"Core concepts and architecture in {sk}" for sk in (existing_skills[:2] + missing_required[:3])
    ] or [f"Role-specific fundamentals for {req.target_role}"]

    areas_for_improvement = []
    if missing_required:
        areas_for_improvement.append(f"Close {len(missing_required)} core technical skill gap(s): {', '.join(missing_required[:5])}.")
    if req.required_certifications:
        areas_for_improvement.append(f"Consider relevant certifications: {', '.join(req.required_certifications)}.")
    if not areas_for_improvement:
        areas_for_improvement.append("Strong skill coverage! Focus on system design and quantified project impact.")

    return {
        "target_role": req.target_role,
        "existing_skills": existing_skills if existing_skills else cand_tech[:10],
        "missing_technical_skills": missing_required + missing_preferred,
        "missing_soft_skills": missing_soft,
        "required_certifications": req.required_certifications,
        "areas_for_improvement": areas_for_improvement,
        "roadmap": roadmap,
        "interview_prep_topics": interview_topics,
    }
