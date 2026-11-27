from datetime import datetime, timezone
from app.schemas.health import HealthResponse
from app.core.config import settings

def get_system_health() -> HealthResponse:
    """
    Returns current health status of backend and indicates AI model readiness.
    Explicitly states that AI model is not configured yet per Task 1 specifications.
    """
    return HealthResponse(
        status="healthy",
        service=settings.PROJECT_NAME,
        version=settings.VERSION,
        problem_statement="SIH26070",
        ai_model_configured=False,
        ai_model_status="Not configured yet (Task 1 foundation phase: model development scheduled for subsequent tasks)",
        timestamp=datetime.now(timezone.utc).isoformat()
    )

