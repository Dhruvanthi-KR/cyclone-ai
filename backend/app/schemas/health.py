from pydantic import BaseModel, Field

class HealthResponse(BaseModel):
    status: str = Field(..., description="Service health status", examples=["healthy"])
    service: str = Field(..., description="Service name", examples=["Cyclone AI"])
    version: str = Field(..., description="Application version", examples=["0.1.0-foundation"])
    problem_statement: str = Field(default="SIH26070", description="Smart India Hackathon problem statement ID")
    ai_model_configured: bool = Field(default=False, description="Whether the AI/ML model is configured")
    ai_model_status: str = Field(
        ...,
        description="Detailed status of the AI/ML cyclone detection model",
        examples=["Not configured yet (pending Task 2 & subsequent ML tasks)"]
    )
    timestamp: str = Field(..., description="UTC timestamp of the health check")
