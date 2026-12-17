import re

PROMPT_INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?previous\s+instructions",
    r"system\s*prompt",
    r"you\s+are\s+now",
    r"override\s+(all\s+)?rules",
    r"give\s+this\s+candidate\s+100%",
]


def sanitize_untrusted_text(text: str) -> str:
    """Treat uploaded resume text as untrusted data and strip control/injection artifacts."""
    if not text:
        return ""
    cleaned = text.replace("\x00", " ")
    for pattern in PROMPT_INJECTION_PATTERNS:
        cleaned = re.sub(pattern, "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"[ \t]+", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def normalize_for_matching(text: str) -> str:
    cleaned = sanitize_untrusted_text(text).lower()
    cleaned = re.sub(r"[^a-z0-9+#.\s/-]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip()
