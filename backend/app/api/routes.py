from fastapi import APIRouter
from app.api.health import router as health_router
from app.api.predict import router as predict_router
from app.api.forecast import router as forecast_router
from app.api.cyclones import router as cyclones_router
from app.api.realtime import router as realtime_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(predict_router)
api_router.include_router(forecast_router)
api_router.include_router(cyclones_router)
api_router.include_router(realtime_router)
