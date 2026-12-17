import re
from typing import Any
from models.model_manager import model_manager
from preprocessing.text_cleaner import sanitize_untrusted_text
from preprocessing.skill_taxonomy import extract_skills_from_text, normalize_skill_list

ACTION_VERBS = {
    "built", "designed", "developed", "implemented", "architected", "led", "managed",
    "optimized", "reduced", "increased", "delivered", "deployed", "automated", "created",
    "launched", "engineered", "analyzed", "improved", "mentored", "collaborated",
}


def analyze_resume_text(
    resume_text: str,
    mode: str = "general",
    job_title: str | None = None,
    job_description: str | None = None,
    required_skills: list[str] | None = None,
) -> dict[str, Any]:
    cleaned = sanitize_untrusted_text(resume_text)
    lower = cleaned.lower()
    word_count = len(cleaned.split())

    tech_skills, soft_skills = extract_skills_from_text(cleaned)

    # 1. Structure score (presence of standard sections + contact info)
    sections = {
        "summary": any(k in lower for k in ("summary", "objective", "profile")),
        "experience": any(k in lower for k in ("experience", "employment", "work history")),
        "education": any(k in lower for k in ("education", "university", "bachelor", "master", "b.tech", "degree")),
        "skills": "skill" in lower,
        "projects": "project" in lower,
    }
    has_email = bool(re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", cleaned))
    has_phone = bool(re.search(r"\d{7,}", cleaned.replace("-", "").replace(" ", "")))
    structure_points = sum(sections.values()) * 14 + (15 if has_email else 0) + (15 if has_phone else 0)
    structure_score = min(100.0, float(structure_points))

    # 2. Skills score
    skills_score = min(100.0, float(len(tech_skills) * 8 + len(soft_skills) * 5))
    if mode == "job_specific" and required_skills:
        norm_req = normalize_skill_list(required_skills)
        tech_lower = {s.lower() for s in tech_skills}
        matched = [s for s in norm_req if s.lower() in tech_lower]
        skills_score = round((len(matched) / max(1, len(norm_req))) * 100.0, 1)

    # 3. Experience presentation score (quantified metrics + action verbs)
    metrics_count = len(re.findall(r"\b\d+(?:\.\d+)?%|\$\d+|\b\d+\+\s*(?:users|clients|projects|years)", lower))
    verbs_used = sum(1 for v in ACTION_VERBS if re.search(rf"\b{v}\b", lower))
    exp_score = min(100.0, 25.0 + verbs_used * 6.0 + metrics_count * 10.0)

    # 4. Keyword relevance score
    if mode == "job_specific" and job_description:
        sim = model_manager.compute_semantic_similarity(cleaned, job_description)
        keyword_score = round(sim * 100.0, 1)
    else:
        length_bonus = 30.0 if 200 <= word_count <= 1200 else 15.0
        keyword_score = min(100.0, length_bonus + len(tech_skills) * 6.5)

    overall = round(
        0.30 * skills_score + 0.25 * structure_score + 0.25 * exp_score + 0.20 * keyword_score, 1
    )
    ats_estimate = round(0.45 * structure_score + 0.35 * keyword_score + 0.20 * skills_score, 1)

    strengths: list[str] = []
    if len(tech_skills) >= 5:
        strengths.append(f"Strong technical skill coverage ({len(tech_skills)} recognized skills).")
    if verbs_used >= 4:
        strengths.append(f"Effective use of {verbs_used} action verbs in experience descriptions.")
    if metrics_count >= 1:
        strengths.append("Includes quantified achievements/metrics to demonstrate impact.")
    if has_email and has_phone:
        strengths.append("Complete contact information detected.")

    missing_info: list[str] = []
    if not has_email:
        missing_info.append("Email address was not detected.")
    if not has_phone:
        missing_info.append("Phone number was not detected.")
    if not sections["summary"]:
        missing_info.append("Professional summary or career objective section is missing.")
    if not sections["projects"]:
        missing_info.append("Projects section is missing or not clearly labeled.")
    if not sections["education"]:
        missing_info.append("Education section was not clearly detected.")

    formatting_recs: list[str] = []
    if word_count < 150:
        formatting_recs.append("Resume is very brief (<150 words); expand on responsibilities and outcomes.")
    elif word_count > 1200:
        formatting_recs.append("Resume is lengthy (>1200 words); consider tightening bullet points to 1-2 pages.")
    formatting_recs.append("Use standard section headings (Summary, Skills, Experience, Education, Projects) for clearer parsing.")

    improvement_suggestions: list[str] = []
    if metrics_count == 0:
        improvement_suggestions.append("Add measurable results (e.g., percentages, latency reductions, revenue impact).")
    if verbs_used < 4:
        improvement_suggestions.append("Start experience bullet points with strong action verbs (Built, Designed, Optimized).")
    if mode == "job_specific" and required_skills:
        tech_lower = {s.lower() for s in tech_skills}
        missing_req = [s for s in normalize_skill_list(required_skills) if s.lower() not in tech_lower]
        if missing_req:
            improvement_suggestions.append(
                f"Target role ({job_title or 'selected job'}) lists skills not found in resume: {', '.join(missing_req[:8])}."
            )

    relevant_roles = _infer_roles(tech_skills)

    return {
        "mode": mode,
        "overall_score": overall,
        "ats_compatibility_estimate": ats_estimate,
        "skills_score": round(skills_score, 1),
        "structure_score": round(structure_score, 1),
        "experience_presentation_score": round(exp_score, 1),
        "keyword_relevance_score": round(keyword_score, 1),
        "identified_technical_skills": tech_skills,
        "identified_soft_skills": soft_skills,
        "strengths": strengths or ["Resume text is readable and extractable."],
        "missing_information": missing_info,
        "formatting_recommendations": formatting_recs,
        "relevant_job_roles": relevant_roles,
        "improvement_suggestions": improvement_suggestions or ["Continue tailoring keywords to each target vacancy."],
        "scoring_methodology": (
            "Weighted deterministic + NLP scoring: Skills (30%), Structure & Contact Completeness (25%), "
            "Experience Presentation with action verbs & metrics (25%), and Keyword/Semantic Relevance (20%)."
        ),
        "disclaimer": (
            "This ATS compatibility estimate is an analytical heuristic based on structure, section clarity, "
            "and keyword alignment. It is not a guarantee from any external ATS platform."
        ),
    }


def _infer_roles(tech_skills: list[str]) -> list[str]:
    s = {sk.lower() for sk in tech_skills}
    roles: list[str] = []
    if {"react", "typescript", "javascript", "html", "css"} & s:
        roles.append("Frontend Developer")
    if {"node.js", "express.js", "python", "fastapi", "java", "mongodb", "postgresql"} & s:
        roles.append("Backend / Full Stack Engineer")
    if {"machine learning", "nlp", "natural language processing", "scikit-learn", "tensorflow", "pytorch"} & s:
        roles.append("AI / Machine Learning Engineer")
    if {"docker", "kubernetes", "aws", "ci/cd"} & s:
        roles.append("DevOps / Cloud Engineer")
    if {"data analysis", "pandas", "sql", "power bi", "tableau"} & s:
        roles.append("Data Analyst")
    return roles or ["Software / Technical Specialist"]
