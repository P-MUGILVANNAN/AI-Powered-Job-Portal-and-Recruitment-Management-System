from fastapi import Header, HTTPException, status
from core.config import settings


async def verify_internal_secret(
    x_ai_service_secret: str | None = Header(default=None, alias="X-AI-Service-Secret"),
) -> None:
    if not x_ai_service_secret or x_ai_service_secret != settings.AI_SERVICE_SECRET:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing internal AI service authentication secret",
        )
