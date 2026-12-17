import io
import re
from typing import Any
import fitz  # PyMuPDF
from docx import Document

from models.model_manager import model_manager
from preprocessing.text_cleaner import sanitize_untrusted_text
from preprocessing.skill_taxonomy import extract_skills_from_text

EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}")
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}")
LINKEDIN_RE = re.compile(r"https?://(?:www\.)?linkedin\.com/in/[a-zA-Z0-9_-]+", re.IGNORECASE)
GITHUB_RE = re.compile(r"https?://(?:www\.)?github\.com/[a-zA-Z0-9_-]+", re.IGNORECASE)
YEARS_EXP_RE = re.compile(r"(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience", re.IGNORECASE)


def extract_text_from_pdf(content: bytes) -> str:
    text_parts: list[str] = []
    with fitz.open(stream=content, filetype="pdf") as doc:
        for page in doc:
            text_parts.append(page.get_text("text"))
    return "\n".join(text_parts)


def extract_text_from_docx(content: bytes) -> str:
    doc = Document(io.BytesIO(content))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                paragraphs.append(row_text)
    return "\n".join(paragraphs)


def _extract_section(lines: list[str], section_keywords: tuple[str, ...]) -> list[str]:
    captured: list[str] = []
    in_section = False
    stop_headers = (
        "education",
        "experience",
        "work experience",
        "skills",
        "projects",
        "certifications",
        "summary",
        "objective",
        "languages",
        "awards",
    )
    for line in lines:
        stripped = line.strip()
        lower = stripped.lower().rstrip(":")
        if any(lower == kw or lower.startswith(kw + " ") for kw in section_keywords) and len(stripped) < 45:
            in_section = True
            continue
        if in_section:
            if any(lower == stop or lower.startswith(stop + ":") for stop in stop_headers) and len(stripped) < 45:
                break
            if stripped:
                captured.append(stripped)
            if len(captured) >= 15:
                break
    return captured


def parse_resume_bytes(filename: str, content: bytes) -> dict[str, Any]:
    lower_name = filename.lower()
    if lower_name.endswith(".pdf"):
        raw_text = extract_text_from_pdf(content)
    elif lower_name.endswith(".docx"):
        raw_text = extract_text_from_docx(content)
    else:
        raise ValueError("Unsupported file format. Only PDF and DOCX are supported.")

    cleaned_text = sanitize_untrusted_text(raw_text)
    if len(cleaned_text) < 15:
        raise ValueError("Resume appears to be empty or image-only with no extractable text.")

    lines = [ln.strip() for ln in cleaned_text.splitlines() if ln.strip()]
    emails = EMAIL_RE.findall(cleaned_text)
    phones = PHONE_RE.findall(cleaned_text)
    linkedin = LINKEDIN_RE.findall(cleaned_text)
    github = GITHUB_RE.findall(cleaned_text)

    candidate_name = lines[0] if lines and len(lines[0].split()) <= 5 and "@" not in lines[0] else None

    tech_skills, soft_skills = extract_skills_from_text(cleaned_text)
    entities = model_manager.extract_entities(cleaned_text)

    edu_lines = _extract_section(lines, ("education", "academic background", "qualifications"))
    exp_lines = _extract_section(lines, ("experience", "work experience", "employment history", "professional experience"))
    cert_lines = _extract_section(lines, ("certifications", "licenses", "certificates"))
    proj_lines = _extract_section(lines, ("projects", "key projects", "personal projects"))

    years_matches = [float(m) for m in YEARS_EXP_RE.findall(cleaned_text)]
    estimated_years = max(years_matches) if years_matches else (1.0 if exp_lines else 0.0)

    education = [{"degree": ln, "institution": "", "year": ""} for ln in edu_lines[:5]]
    experience = [{"title": ln, "company": "", "duration": "", "summary": ln} for ln in exp_lines[:6]]
    projects = [{"title": ln[:80], "description": ln} for ln in proj_lines[:5]]

    return {
        "extracted_text": cleaned_text,
        "contact_info": {
            "name": candidate_name,
            "email": emails[0] if emails else None,
            "phone": phones[0] if phones else None,
            "location": entities["GPE"][0] if entities.get("GPE") else None,
            "linkedin": linkedin[0] if linkedin else None,
            "github": github[0] if github else None,
        },
        "technical_skills": tech_skills,
        "soft_skills": soft_skills,
        "education": education,
        "experience": experience,
        "certifications": cert_lines[:8],
        "projects": projects,
        "entities": entities,
        "keywords": (tech_skills + soft_skills)[:25],
        "total_experience_years": estimated_years,
    }
