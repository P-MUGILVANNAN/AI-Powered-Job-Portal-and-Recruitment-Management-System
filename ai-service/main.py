import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from core.config import settings
from models.model_manager import model_manager
from api.routes import router as ai_router

logging.basicConfig(
    level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("ai_service")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting AI/ML microservice and loading NLP models...")
    model_manager.load_models()
    logger.info(
        "Models initialized. Embedding backend: %s (model=%s) | NLP backend: %s",
        model_manager.embedding_backend,
        model_manager.active_model_name,
        model_manager.nlp_backend,
    )
    yield
    logger.info("Shutting down AI/ML microservice.")


app = FastAPI(
    title="TalentSphere AI Microservice",
    version="1.0.0",
    description="NLP & ML Microservice for Resume Parsing, Skill Extraction, Job Matching, and Candidate Screening",
    lifespan=lifespan,
)


@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "models_loaded": model_manager.models_loaded,
        "embedding_backend": model_manager.embedding_backend,
        "embedding_model": model_manager.active_model_name,
        "nlp_backend": model_manager.nlp_backend,
        "spacy_loaded": model_manager.spacy_loaded,
    }


app.include_router(ai_router)
