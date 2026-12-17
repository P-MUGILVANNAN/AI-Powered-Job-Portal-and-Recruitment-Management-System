# System Architecture, Database Design & AI Evaluation Report

## 1. Project Abstract & Problem Statement
Traditional job portals rely on brittle keyword matching and fragmented manual workflows across resume screening, assessments, interview scheduling, and offer management. **TalentSphere AI** unifies job seekers, employers, and platform administrators into a three-tier, AI-assisted recruitment ecosystem with explainable scoring, real-time notifications, and strict role-based data isolation.

## 2. Three-Service System Architecture
```mermaid
flowchart LR
  FE["React + TypeScript Frontend (5173)"] -->|"REST API /api/v1 + Socket.IO"| BE["Node.js + Express Backend (4000)"]
  BE -->|"Mongoose ODM"| DB[("MongoDB (27017)")]
  BE -->|"Internal REST + X-AI-Service-Secret"| AI["Python FastAPI AI Service (8000)"]
```

## 3. Core Recruitment Workflow (Sequence)
```mermaid
sequenceDiagram
  participant C as Job Seeker
  participant FE as React Frontend
  participant BE as Node.js Backend
  participant AI as FastAPI AI Service
  participant E as Employer/Recruiter

  C->>FE: Upload PDF/DOCX Resume
  FE->>BE: POST /api/v1/resumes/upload
  BE->>AI: POST /api/v1/resume/parse
  AI-->>BE: Extracted Skills, Entities, Text
  BE-->>FE: Parsed Preview (Confirm to Sync)
  C->>FE: Apply for Job Vacancy
  FE->>BE: POST /api/v1/applications
  E->>FE: Run AI Candidate Screening
  FE->>BE: POST /api/v1/screening/jobs/:jobId
  BE->>AI: POST /api/v1/candidates/rank
  AI-->>BE: Ranked Matches + Explanations
  E->>FE: Move Stage / Schedule Interview / Issue PDF Offer
```

## 4. Database Architecture (37 MongoDB Collections)
- **Identity & Auth**: `User`, `RefreshToken`, `AuditLog`, `SystemSetting`
- **Profiles & Companies**: `CandidateProfile`, `EmployerProfile`, `Company`, `RecruitmentTeam`
- **Jobs & Discovery**: `JobCategory`, `Skill`, `Job`, `SavedJob`, `JobAlert`
- **AI & Resumes**: `Resume`, `ResumeAnalysis`, `JobRecommendation`, `CandidateScreening`, `SkillGapAnalysis`, `LearningResource`, `CareerAssistantConversation`
- **ATS & Hiring**: `Application`, `ApplicationStatusHistory`, `RecruitmentPipeline`, `RecruiterNote`, `Assessment`, `Question`, `AssessmentAttempt`, `AssessmentResult`, `Interview`, `InterviewFeedback`, `OfferLetter`
- **Portal & Governance**: `Notification`, `Testimonial`, `FAQ`, `CareerArticle`, `ContactEnquiry`, `Complaint`

Key integrity constraints:
- Compound unique index `{ jobId: 1, candidateId: 1 }` on `Application` prevents duplicate applications.
- Compound unique index `{ candidateId: 1, jobId: 1 }` on `SavedJob` prevents duplicate saves.
- Interview scheduling enforces overlap detection for `interviewerId` across `startDateTime` and `endDateTime`.

## 5. AI Matching Formula & Responsible AI
Default configurable weighted matching formula:
- **Technical Skill Matching**: 40% (canonicalized via skill taxonomy aliases)
- **Semantic Job-Description Similarity**: 25% (SentenceTransformer `all-MiniLM-L6-v2` with TF-IDF cosine similarity fallback)
- **Experience Relevance**: 15%
- **Qualification Relevance**: 10%
- **Candidate Preference Matching**: 10%

**Responsible AI Safeguards**:
1. Sensitive attributes (gender, age, religion, caste, race, disability, photo, marital status) are excluded from all ranking inputs.
2. Missing profile fields are handled explicitly with neutral baselines and transparent notes rather than treated as disqualifiers.
3. Uploaded resume text is sanitized against prompt-injection patterns.
4. AI scores serve strictly as decision-support; human recruiters can override and log reasons.

## 6. Future Enhancements
- Cloud object storage (S3/GCS) adapter for multi-region resume storage
- Calendar OAuth sync (Google Calendar / Microsoft Outlook)
- Multilingual resume parsing and cross-lingual embeddings
