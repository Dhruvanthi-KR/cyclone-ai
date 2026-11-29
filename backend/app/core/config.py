import os
from typing import List, Optional

class Settings:
    PROJECT_NAME: str = "Cyclone AI"
    DESCRIPTION: str = "AI-Powered Cyclone Detection and Monitoring API for SIH26070"
    VERSION: str = "0.1.0-foundation"
    API_PREFIX: str = "/api"
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    
    # CORS Configuration
    # Reads comma-separated origins from CORS_ORIGINS env var, with safe localhost fallbacks
    @property
    def CORS_ORIGINS(self) -> List[str]:
        raw_origins = os.getenv("CORS_ORIGINS", "")
        default_origins = [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "https://cyclone-ai-ruddy.vercel.app",
            "https://cyclone-ai.vercel.app",
        ]
        if not raw_origins:
            return default_origins
        configured = [o.strip() for o in raw_origins.split(",") if o.strip()]
        for o in default_origins:
            if o not in configured:
                configured.append(o)
        return configured

    # Regex to support Vercel preview & production deployments (e.g. https://*.vercel.app)
    @property
    def CORS_ORIGIN_REGEX(self) -> Optional[str]:
        regex = os.getenv("CORS_ORIGIN_REGEX", r"^https:\/\/.*\.vercel\.app$")
        return regex.strip() if regex and regex.strip() else None

settings = Settings()

