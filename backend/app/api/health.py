from fastapi import APIRouter, status
from app.schemas.health import HealthResponse
from app.services.health_service import get_system_health

router = APIRouter(tags=["Health"])

@router.get("/health", response_model=HealthResponse, status_code=status.HTTP_200_OK)
async def check_health() -> HealthResponse:
    """
    Get system health status.
    Verifies that FastAPI is running and confirms that AI model has not been configured yet.
    """
    return get_system_health()

