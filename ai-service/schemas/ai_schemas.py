from typing import Optional, Literal
from pydantic import BaseModel, Field


class MatchingWeights(BaseModel):
    skills: float = Field(default=0.40, ge=0.0, le=1.0)
    semantic: float = Field(default=0.25, ge=0.0, le=1.0)
    experience: float = Field(default=0.15, ge=0.0, le=1.0)
    qualification: float = Field(default=0.10, ge=0.0, le=1.0)
    preference: float = Field(default=0.10, ge=0.0, le=1.0)


class CandidateMatchInput(BaseModel):
    candidate_id: str
    technical_skills: list[str] = Field(default_factory=list)
    soft_skills: list[str] = Field(default_factory=list)
    experience_years: Optional[float] = None
    education_levels: list[str] = Field(default_factory=list)
    preferred_roles: list[str] = Field(default_factory=list)
    preferred_locations: list[str] = Field(default_factory=list)
    work_mode_preference: list[str] = Field(default_factory=list)
    expected_salary_min: Optional[float] = None
    expected_salary_max: Optional[float] = None
    resume_text: Optional[str] = None
    assessment_score: Optional[float] = None


class JobMatchInput(BaseModel):
    job_id: str
    title: str
    description: str
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    educational_qualifications: list[str] = Field(default_factory=list)
    min_experience_years: float = 0.0
    max_experience_years: float = 10.0
    location: Optional[str] = None
    work_mode: Optional[str] = None
    min_salary: Optional[float] = None
    max_salary: Optional[float] = None


class ResumeAnalyzeRequest(BaseModel):
    resume_text: str = Field(..., min_length=20)
    mode: Literal["general", "job_specific"] = "general"
    job_title: Optional[str] = None
    job_description: Optional[str] = None
    required_skills: list[str] = Field(default_factory=list)


class JobMatchRequest(BaseModel):
    candidate: CandidateMatchInput
    job: JobMatchInput
    weights: Optional[MatchingWeights] = None


class JobRecommendRequest(BaseModel):
    candidate: CandidateMatchInput
    jobs: list[JobMatchInput]
    weights: Optional[MatchingWeights] = None
    top_k: int = Field(default=20, ge=1, le=100)


class CandidateRankRequest(BaseModel):
    job: JobMatchInput
    candidates: list[CandidateMatchInput]
    weights: Optional[MatchingWeights] = None


class SkillExtractRequest(BaseModel):
    text: str = Field(..., min_length=5)


class SkillGapRequest(BaseModel):
    candidate_skills: list[str] = Field(default_factory=list)
    candidate_soft_skills: list[str] = Field(default_factory=list)
    target_role: str
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    required_certifications: list[str] = Field(default_factory=list)


class CareerRecommendRequest(BaseModel):
    query: str = Field(..., min_length=2)
    candidate_skills: list[str] = Field(default_factory=list)
    experience_years: float = 0.0
    preferred_roles: list[str] = Field(default_factory=list)
    recent_applications_count: int = 0
    resume_score: Optional[float] = None
