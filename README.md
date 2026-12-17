# TalentSphere AI — AI-Powered Job Portal and Recruitment Management System

A production-ready, full-stack **AI-Powered Job Portal and Recruitment Management System** built with a modular three-service architecture:
- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS + TanStack Query + Zustand + Recharts
- **Backend**: Node.js + Express.js + TypeScript + MongoDB (Mongoose) + Socket.IO + Swagger
- **AI/ML Microservice**: Python + FastAPI + Scikit-learn + Sentence Transformers / TF-IDF + PyMuPDF + python-docx

## Default Local Development Ports
- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:4000` (Swagger Docs: `http://localhost:4000/api-docs`)
- **AI Microservice**: `http://localhost:8000` (OpenAPI Docs: `http://localhost:8000/docs`)
- **MongoDB**: `mongodb://localhost:27017/ai_job_portal`

## Quick Start (Docker Compose)
```bash
docker compose up --build
```
Then seed demo data:
```bash
docker compose exec backend npm run seed
```

## Quick Start (Local Development without Docker)
1. **Configure Environment Variables**:
   Copy `.env.example` to `.env` in `backend/`, `frontend/`, and `ai-service/`.
2. **Start AI Microservice**:
   ```bash
   cd ai-service
   pip install -r requirements.txt
   uvicorn main:app --host 0.0.0.0 --port 8000
   ```
3. **Start Backend & Seed Database**:
   ```bash
   cd backend
   npm install
   npm run seed
   npm run dev
   ```
4. **Start Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Development Demo Credentials
*(Disabled automatically when `NODE_ENV=production`)*
- **Super Admin**: `admin@jobportal.demo` / `Admin@123`
- **Employer / Recruiter**: `recruiter@jobportal.demo` / `Recruiter@123`
- **Job Seeker**: `candidate@jobportal.demo` / `Candidate@123`

## Running Tests & AI Evaluation
- **Backend Integration Tests (Vitest + Supertest + MongoDB Memory Server)**:
  ```bash
  cd backend && npm test
  ```
- **AI Microservice Unit Tests (Pytest)**:
  ```bash
  cd ai-service && python -m pytest -v
  ```
- **AI Model Evaluation Pipeline**:
  ```bash
  cd ai-service && python -m evaluation.evaluate_models
  ```
