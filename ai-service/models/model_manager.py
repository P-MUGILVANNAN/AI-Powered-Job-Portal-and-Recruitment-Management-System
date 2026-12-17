import logging
import os
import re
from typing import Optional
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from core.config import settings

logger = logging.getLogger("ai_service.models")


class ModelManager:
    """Singleton model manager that loads NLP and embedding models once at startup."""

    def __init__(self) -> None:
        self.embedding_model = None
        self.nlp = None
        self.models_loaded: bool = False
        self.embedding_backend: str = "tfidf"
        self.active_model_name: str = settings.EMBEDDING_MODEL_NAME
        self.spacy_loaded: bool = False
        self.nlp_backend: str = "regex_nltk_fallback"

    def _resolve_repo_id(self, model_name: str) -> str:
        name = model_name.strip()
        if "/" not in name:
            return f"sentence-transformers/{name}"
        return name

    def load_models(self, force_reload: bool = False) -> None:
        if self.models_loaded and not force_reload:
            return

        if settings.MODEL_CACHE_DIR:
            os.makedirs(settings.MODEL_CACHE_DIR, exist_ok=True)

        # Load spaCy model if compatible and installed; otherwise retain regex/NLTK fallback
        try:
            import spacy

            try:
                self.nlp = spacy.load("en_core_web_sm")
                self.spacy_loaded = True
                self.nlp_backend = "spacy_en_core_web_sm"
                logger.info("Loaded spaCy model en_core_web_sm")
            except OSError:
                self.nlp = spacy.blank("en")
                self.spacy_loaded = False
                self.nlp_backend = "spacy_blank_en"
                logger.warning("en_core_web_sm not found; using spaCy blank English pipeline")
        except Exception as exc:
            logger.info("spaCy unavailable (%s); using regex/NLTK tokenizer fallback", exc)
            self.nlp = None
            self.spacy_loaded = False
            self.nlp_backend = "regex_nltk_fallback"

        # Load SentenceTransformer offline from configurable local path or HF snapshot cache
        try:
            from huggingface_hub import snapshot_download
            from sentence_transformers import SentenceTransformer

            model_source = None
            if settings.LOCAL_MODEL_PATH and os.path.isdir(settings.LOCAL_MODEL_PATH):
                model_source = settings.LOCAL_MODEL_PATH
                logger.info("Loading SentenceTransformer from LOCAL_MODEL_PATH: %s", model_source)
            else:
                repo_id = self._resolve_repo_id(settings.EMBEDDING_MODEL_NAME)
                cache_dir = settings.MODEL_CACHE_DIR.strip() or None
                model_source = snapshot_download(
                    repo_id=repo_id,
                    local_files_only=True,
                    cache_dir=cache_dir,
                )
                logger.info("Resolved offline Hugging Face snapshot for %s", repo_id)

            self.embedding_model = SentenceTransformer(model_source, local_files_only=True)
            self.embedding_backend = "sentence_transformer"
            self.active_model_name = settings.EMBEDDING_MODEL_NAME
            logger.info(
                "Loaded SentenceTransformer offline successfully (backend=%s, model=%s)",
                self.embedding_backend,
                self.active_model_name,
            )
        except Exception as exc:
            logger.warning(
                "SentenceTransformer could not be loaded offline (%s). Falling back to TF-IDF cosine similarity.",
                exc,
            )
            self.embedding_model = None
            self.embedding_backend = "tfidf"

        self.models_loaded = True

    def encode_texts(self, texts: list[str]) -> Optional[np.ndarray]:
        if not self.embedding_model or not texts:
            return None
        return self.embedding_model.encode(texts, normalize_embeddings=True, show_progress_bar=False)

    def compute_semantic_similarity(self, text_a: str, text_b: str) -> float:
        a = (text_a or "").strip()
        b = (text_b or "").strip()
        if not a or not b:
            return 0.0

        if self.embedding_model is not None:
            embeddings = self.encode_texts([a, b])
            if embeddings is not None and len(embeddings) == 2:
                score = float(np.dot(embeddings[0], embeddings[1]))
                return max(0.0, min(1.0, score))

        return self.compute_tfidf_similarity(a, b)

    def compute_tfidf_similarity(self, text_a: str, text_b: str) -> float:
        a = (text_a or "").strip()
        b = (text_b or "").strip()
        if not a or not b:
            return 0.0
        try:
            vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
            matrix = vectorizer.fit_transform([a, b])
            sim = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
            return max(0.0, min(1.0, sim))
        except ValueError:
            return 0.0

    def extract_entities(self, text: str) -> dict[str, list[str]]:
        entities: dict[str, list[str]] = {"ORG": [], "GPE": [], "PERSON": []}
        if self.nlp is not None and self.spacy_loaded:
            doc = self.nlp(text[:15000])
            for ent in doc.ents:
                if ent.label_ in entities and ent.text.strip() not in entities[ent.label_]:
                    entities[ent.label_].append(ent.text.strip())
        else:
            orgs = re.findall(
                r"\b(?:[A-Z][a-zA-Z0-9&]+(?:\s+(?:Inc|Ltd|LLC|Corp|Technologies|Systems|Solutions|Labs|AI|Group)))\b",
                text,
            )
            entities["ORG"] = list(dict.fromkeys(orgs))[:15]
        return entities


model_manager = ModelManager()
