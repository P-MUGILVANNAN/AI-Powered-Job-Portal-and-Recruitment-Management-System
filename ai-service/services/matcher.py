from typing import Any
from models.model_manager import model_manager
from preprocessing.skill_taxonomy import normalize_skill_list
from preprocessing.text_cleaner import sanitize_untrusted_text
from schemas.ai_schemas import CandidateMatchInput, JobMatchInput, MatchingWeights


def compute_match(
    candidate: CandidateMatchInput,
    job: JobMatchInput,
    weights: MatchingWeights | None = None,
) -> dict[str, Any]:
    w = weights or MatchingWeights()
    total_w = w.skills + w.semantic + w.experience + w.qualification + w.preference
    if total_w <= 0:
        w = MatchingWeights()
        total_w = 1.0

    missing_info_notes: list[str] = []

    # 1. Technical Skill Matching (40% default)
    cand_skills = normalize_skill_list(candidate.technical_skills)
    req_skills = normalize_skill_list(job.required_skills)
    pref_skills = normalize_skill_list(job.preferred_skills)

    cand_lower = {s.lower(): s for s in cand_skills}
    matching_skills = [s for s in req_skills if s.lower() in cand_lower]
    missing_skills = [s for s in req_skills if s.lower() not in cand_lower]

    if not req_skills:
        skill_score = 75.0
        missing_info_notes.append("Job listing did not specify required skills; neutral baseline applied.")
    elif not cand_skills:
        skill_score = 0.0
        missing_info_notes.append("Candidate profile/resume has no technical skills listed yet.")
    else:
        req_ratio = len(matching_skills) / len(req_skills)
        pref_matches = sum(1 for s in pref_skills if s.lower() in cand_lower)
        pref_bonus = (pref_matches / len(pref_skills)) * 10.0 if pref_skills else 0.0
        skill_score = min(100.0, req_ratio * 90.0 + pref_bonus)

    # 2. Semantic Job-Description Similarity (25% default)
    cand_text_parts = [
        " ".join(cand_skills),
        " ".join(candidate.preferred_roles),
        sanitize_untrusted_text(candidate.resume_text or ""),
    ]
    cand_text = " ".join(p for p in cand_text_parts if p).strip()
    job_text = f"{job.title} {job.description} {' '.join(req_skills)}".strip()

    if not cand_text:
        semantic_score = 50.0
        missing_info_notes.append("Insufficient candidate text for semantic comparison; neutral score used.")
    else:
        sim = model_manager.compute_semantic_similarity(cand_text, job_text)
        semantic_score = round(sim * 100.0, 1)

    # 3. Experience Relevance (15% default)
    if candidate.experience_years is None:
        exp_score = 50.0
        exp_relevance = "Experience years not specified (treated neutrally)."
        missing_info_notes.append("Candidate experience years not provided; treated neutrally.")
    else:
        yrs = candidate.experience_years
        if yrs >= job.min_experience_years and yrs <= job.max_experience_years + 3:
            exp_score = 100.0
            exp_relevance = f"Strong match ({yrs} yrs within {job.min_experience_years}-{job.max_experience_years} yrs range)."
        elif yrs >= job.min_experience_years:
            exp_score = 85.0
            exp_relevance = f"Exceeds experience range ({yrs} yrs vs {job.min_experience_years}-{job.max_experience_years} yrs)."
        elif job.min_experience_years > 0:
            ratio = yrs / job.min_experience_years
            exp_score = max(25.0, round(ratio * 80.0, 1))
            exp_relevance = f"Below preferred minimum ({yrs} yrs vs {job.min_experience_years} yrs)."
        else:
            exp_score = 100.0
            exp_relevance = "Entry-level friendly."

    # 4. Qualification Relevance (10% default)
    if not job.educational_qualifications:
        qual_score = 80.0
    elif not candidate.education_levels:
        qual_score = 50.0
        missing_info_notes.append("Candidate education details not provided; treated neutrally.")
    else:
        edu_blob = " ".join(candidate.education_levels).lower()
        req_blob = " ".join(job.educational_qualifications).lower()
        tokens = [t for t in req_blob.split() if len(t) > 2]
        hits = sum(1 for t in tokens if t in edu_blob)
        qual_score = min(100.0, 40.0 + (hits / max(1, len(tokens))) * 60.0)

    # 5. Candidate Preference Matching (10% default)
    pref_checks: list[float] = []
    if job.work_mode and candidate.work_mode_preference:
        pref_checks.append(100.0 if job.work_mode.lower() in [m.lower() for m in candidate.work_mode_preference] else 40.0)
    if job.location and candidate.preferred_locations:
        loc_lower = job.location.lower()
        loc_hit = any(l.lower() in loc_lower or loc_lower in l.lower() for l in candidate.preferred_locations)
        pref_checks.append(100.0 if loc_hit or (job.work_mode == "remote") else 45.0)
    if job.max_salary and candidate.expected_salary_min:
        pref_checks.append(100.0 if job.max_salary >= candidate.expected_salary_min else 40.0)

    if not pref_checks:
        pref_score = 70.0
    else:
        pref_score = sum(pref_checks) / len(pref_checks)

    weighted_total = (
        (w.skills * skill_score)
        + (w.semantic * semantic_score)
        + (w.experience * exp_score)
        + (w.qualification * qual_score)
        + (w.preference * pref_score)
    ) / total_w

    match_pct = round(max(0.0, min(100.0, weighted_total)), 1)

    explanation_parts = [
        f"Matched {len(matching_skills)} of {len(req_skills)} required skills" if req_skills else "No strict skill prerequisites listed",
        f"semantic alignment {semantic_score:.0f}% ({model_manager.embedding_backend})",
        exp_relevance,
    ]

    suggestions = [f"Develop proficiency in {sk}" for sk in missing_skills[:4]]

    return {
        "job_id": job.job_id,
        "candidate_id": candidate.candidate_id,
        "match_percentage": match_pct,
        "breakdown": {
            "skill_score": round(skill_score, 1),
            "semantic_score": round(semantic_score, 1),
            "experience_score": round(exp_score, 1),
            "qualification_score": round(qual_score, 1),
            "preference_score": round(pref_score, 1),
            "assessment_score": candidate.assessment_score,
        },
        "matching_skills": matching_skills,
        "missing_skills": missing_skills,
        "experience_relevance": exp_relevance,
        "explanation": "; ".join(explanation_parts) + ".",
        "skill_development_suggestions": suggestions,
        "missing_info_notes": missing_info_notes,
        "responsible_ai_notice": (
            "Decision-support score only. Personal/sensitive attributes are excluded from matching. "
            "Missing profile fields are handled explicitly rather than treated as disqualifiers."
        ),
    }
