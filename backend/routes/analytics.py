"""
Dashboard analytics, model performance metrics, and model switching routes.
"""
from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import schemas
from config import get_settings
from database import get_db
from ml.prediction import get_predictor
from services.analytics_service import (
    get_dashboard_summary,
    get_fraud_trends,
    get_model_performance,
    get_risk_distribution,
)
from services.fraud_service import score_transactions

router = APIRouter(tags=["Analytics & Model"])


@router.get("/api/dashboard/summary", response_model=schemas.DashboardSummary)
def dashboard_summary(db: Session = Depends(get_db)):
    return get_dashboard_summary(db)


@router.get("/api/dashboard/trends", response_model=List[schemas.FraudTrendPoint])
def fraud_trends(db: Session = Depends(get_db)):
    return get_fraud_trends(db)


@router.get(
    "/api/dashboard/risk-distribution",
    response_model=List[schemas.RiskDistributionPoint],
)
def risk_distribution(db: Session = Depends(get_db)):
    return get_risk_distribution(db)


@router.get("/api/model/performance", response_model=List[schemas.ModelPerformance])
def model_performance(db: Session = Depends(get_db)):
    return get_model_performance(db)


@router.post("/api/model/switch")
def switch_model(payload: schemas.ModelSwitchRequest, db: Session = Depends(get_db)):
    """Switch active model ('gcn' or 'gat') and re-score all transactions."""
    settings = get_settings()
    settings.MODEL_TYPE = payload.model_type
    predictor = get_predictor(payload.model_type)
    updated = score_transactions(db)
    return {
        "active_model": settings.MODEL_TYPE,
        "using_gnn_checkpoint": predictor.using_gnn,
        "rescored_transactions": len(updated),
    }
