"""
FastAPI application entrypoint for FraudGuard (GNN Financial Fraud Detection).
"""
from contextlib import asynccontextmanager
import os
import sys

# Allow running from either `backend/` or the repository root.
BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from config import get_settings
from database import SessionLocal, get_db, init_db
from ml.prediction import get_predictor
from routes import accounts, alerts, analytics, graph, transactions
from services.seed_service import seed_demo_data

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_demo_data(db, force=False)
    finally:
        db.close()
    yield


app = FastAPI(
    title="FraudGuard GNN API",
    description="Graph Neural Network Financial Fraud Detection & Investigation API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(analytics.router)
app.include_router(transactions.router)
app.include_router(accounts.router)
app.include_router(graph.router)
app.include_router(alerts.router)


@app.get("/api/health", tags=["System"])
def health_check():
    predictor = get_predictor(settings.MODEL_TYPE)
    return {
        "status": "ok",
        "active_model": settings.MODEL_TYPE,
        "using_gnn_checkpoint": predictor.using_gnn,
        "fraud_threshold": settings.FRAUD_THRESHOLD,
        "review_threshold": settings.REVIEW_THRESHOLD,
    }


@app.post("/api/seed", tags=["System"])
def reset_seed_data(force: bool = True, db: Session = Depends(get_db)):
    """Seed or reset demo transactions, accounts, alerts, and model metrics."""
    return seed_demo_data(db, force=force)
