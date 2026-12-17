from fastapi import APIRouter, Depends, File, UploadFile, HTTPException, status
from core.config import settings
from core.security import verify_internal_secret
from models.model_manager import model_manager
from preprocessing.skill_taxonomy import extract_skills_from_text
from schemas.ai_schemas import (
    ResumeAnalyzeRequest,
    JobMatchRequest,
    JobRecommendRequest,
    CandidateRankRequest,
    SkillExtractRequest,
    SkillGapRequest,
    CareerRecommendRequest,
)
from services.resume_parser import parse_resume_bytes
from services.resume_analyzer import analyze_resume_text
from services.matcher import compute_match
from services.skill_gap import compute_skill_gap
from services.career_assistant import generate_career_response

router = APIRouter(prefix="/api/v1", dependencies=[Depends(verify_internal_secret)])


@router.post("/resume/parse")
async def parse_resume_endpoint(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")
    content = await file.read()
    if len(content) > settings.MAX_DOCUMENT_SIZE:
        raise HTTPException(status_code=413, detail="File exceeds maximum allowed size")
    try:
        parsed = parse_resume_bytes(file.filename, content)
        return {"success": True, "data": parsed}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("/resume/analyze")
async def analyze_resume_endpoint(payload: ResumeAnalyzeRequest):
    report = analyze_resume_text(
        resume_text=payload.resume_text,
        mode=payload.mode,
        job_title=payload.job_title,
        job_description=payload.job_description,
        required_skills=payload.required_skills,
    )
    return {"success": True, "data": report}


@router.post("/jobs/match")
async def match_job_endpoint(payload: JobMatchRequest):
    result = compute_match(payload.candidate, payload.job, payload.weights)
    return {"success": True, "data": result}


@router.post("/jobs/recommend")
async def recommend_jobs_endpoint(payload: JobRecommendRequest):
    results = [
        compute_match(payload.candidate, job, payload.weights)
        for job in payload.jobs
    ]
    results.sort(key=lambda r: r["match_percentage"], reverse=True)
    return {
        "success": True,
        "data": {
            "recommendations": results[: payload.top_k],
            "embedding_backend": model_manager.embedding_backend,
        },
    }


@router.post("/candidates/rank")
async def rank_candidates_endpoint(payload: CandidateRankRequest):
    ranked = [
        compute_match(cand, payload.job, payload.weights)
        for cand in payload.candidates
    ]
    ranked.sort(key=lambda r: r["match_percentage"], reverse=True)
    return {
        "success": True,
        "data": {
            "ranked_candidates": ranked,
            "embedding_backend": model_manager.embedding_backend,
        },
    }


@router.post("/skills/extract")
async def extract_skills_endpoint(payload: SkillExtractRequest):
    tech, soft = extract_skills_from_text(payload.text)
    return {
        "success": True,
        "data": {
            "technical_skills": tech,
            "soft_skills": soft,
        },
    }


@router.post("/skills/gap-analysis")
async def skill_gap_endpoint(payload: SkillGapRequest):
    analysis = compute_skill_gap(payload)
    return {"success": True, "data": analysis}


@router.post("/career/recommend")
async def career_recommend_endpoint(payload: CareerRecommendRequest):
    response = generate_career_response(payload)
    return {"success": True, "data": response}
