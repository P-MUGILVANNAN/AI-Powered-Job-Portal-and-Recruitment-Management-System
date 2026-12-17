import json
import time
import math
from pathlib import Path
from models.model_manager import model_manager
from preprocessing.skill_taxonomy import extract_skills_from_text
from schemas.ai_schemas import CandidateMatchInput, JobMatchInput
from services.matcher import compute_match


def keyword_match_score(cand_skills: list[str], req_skills: list[str]) -> float:
    if not req_skills:
        return 0.0
    c_set = {s.lower() for s in cand_skills}
    hits = sum(1 for r in req_skills if r.lower() in c_set)
    return (hits / len(req_skills)) * 100.0


def ndcg_at_k(relevances: list[int], k: int) -> float:
    dcg = sum(rel / math.log2(idx + 2) for idx, rel in enumerate(relevances[:k]))
    ideal = sorted(relevances, reverse=True)
    idcg = sum(rel / math.log2(idx + 2) for idx, rel in enumerate(ideal[:k]))
    return dcg / idcg if idcg > 0 else 0.0


def calibrate_threshold(pairs: list[tuple[float, int]]) -> tuple[float, float]:
    """Sweep candidate thresholds on labeled scores to find the best F1 classification threshold."""
    best_thresh = 50.0
    best_f1 = -1.0
    for thresh in [10.0, 15.0, 20.0, 25.0, 30.0, 35.0, 40.0, 45.0, 50.0, 55.0, 60.0]:
        tp = fp = fn = 0
        for score, rel in pairs:
            pred = 1 if score >= thresh else 0
            if pred == 1 and rel == 1:
                tp += 1
            elif pred == 1 and rel == 0:
                fp += 1
            elif pred == 0 and rel == 1:
                fn += 1
        prec = tp / max(1, tp + fp)
        rec = tp / max(1, tp + fn)
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
        if f1 > best_f1:
            best_f1 = f1
            best_thresh = thresh
    return best_thresh, round(best_f1, 4)


def evaluate() -> dict:
    model_manager.load_models()
    dataset_path = Path(__file__).resolve().parents[2] / "datasets" / "evaluation_pairs.json"
    with open(dataset_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    candidates = {c["candidate_id"]: c for c in data["candidates"]}
    jobs = {j["job_id"]: j for j in data["jobs"]}
    labels = data["relevance_labels"]

    methods = ["keyword_only", "tfidf_cosine", "sentence_transformer", "hybrid_weighted"]
    results = {}

    for method in methods:
        if method == "sentence_transformer" and model_manager.embedding_model is None:
            results[method] = {"status": "unavailable"}
            continue

        t0 = time.perf_counter()
        precisions_at_1 = []
        recalls_at_2 = []
        mrrs = []
        ndcgs = []
        all_pairs: list[tuple[float, int]] = []

        for cand_id, cand in candidates.items():
            scored = []
            for job_id, job in jobs.items():
                rel = labels[cand_id][job_id]
                if method == "keyword_only":
                    score = keyword_match_score(cand["technical_skills"], job["required_skills"])
                elif method == "tfidf_cosine":
                    score = model_manager.compute_tfidf_similarity(cand["resume_text"], job["description"]) * 100.0
                elif method == "sentence_transformer":
                    score = model_manager.compute_semantic_similarity(cand["resume_text"], job["description"]) * 100.0
                else:
                    c_in = CandidateMatchInput(**cand)
                    j_in = JobMatchInput(**job)
                    score = compute_match(c_in, j_in)["match_percentage"]

                scored.append((job_id, score, rel))
                all_pairs.append((score, rel))

            scored.sort(key=lambda x: x[1], reverse=True)
            rels = [x[2] for x in scored]
            precisions_at_1.append(rels[0])
            total_rel = max(1, sum(rels))
            recalls_at_2.append(sum(rels[:2]) / total_rel)
            rr = 0.0
            for idx, r in enumerate(rels):
                if r == 1:
                    rr = 1.0 / (idx + 1)
                    break
            mrrs.append(rr)
            ndcgs.append(ndcg_at_k(rels, 3))

        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        best_thresh, best_f1 = calibrate_threshold(all_pairs)

        results[method] = {
            "precision_at_1": round(sum(precisions_at_1) / len(precisions_at_1), 4),
            "recall_at_2": round(sum(recalls_at_2) / len(recalls_at_2), 4),
            "calibrated_threshold": best_thresh,
            "f1_score": best_f1,
            "mrr": round(sum(mrrs) / len(mrrs), 4),
            "ndcg_at_3": round(sum(ndcgs) / len(ndcgs), 4),
            "total_latency_ms": round(elapsed_ms, 2),
        }

    # Skill extraction precision & recall against ground truth technical_skills
    se_tp = se_fp = se_fn = 0
    for cand in candidates.values():
        expected = {s.lower() for s in cand["technical_skills"]}
        extracted_tech, _ = extract_skills_from_text(cand["resume_text"])
        extracted = {s.lower() for s in extracted_tech}
        se_tp += len(expected & extracted)
        se_fp += len(extracted - expected)
        se_fn += len(expected - extracted)

    se_prec = se_tp / max(1, se_tp + se_fp)
    se_rec = se_tp / max(1, se_tp + se_fn)

    output = {
        "embedding_backend": model_manager.embedding_backend,
        "embedding_model": model_manager.active_model_name,
        "nlp_backend": model_manager.nlp_backend,
        "skill_extraction": {
            "precision": round(se_prec, 4),
            "recall": round(se_rec, 4),
        },
        "metrics": results,
    }
    print(json.dumps(output, indent=2))
    return output


if __name__ == "__main__":
    evaluate()
