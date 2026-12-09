"""
Analytics and aggregation queries for the Dashboard & Model Performance pages.
"""
from collections import defaultdict
from datetime import datetime
from typing import List

from sqlalchemy.orm import Session

import models
import schemas
from config import get_settings


def get_dashboard_summary(db: Session) -> schemas.DashboardSummary:
    transactions = db.query(models.Transaction).all()
    total_transactions = len(transactions)
    suspicious_transactions = sum(
        1
        for tx in transactions
        if tx.status in (models.RiskStatus.REVIEW, models.RiskStatus.FRAUD)
    )
    total_amount = float(sum(tx.amount or 0.0 for tx in transactions))
    fraud_amount = float(
        sum(
            tx.amount or 0.0
            for tx in transactions
            if tx.status in (models.RiskStatus.REVIEW, models.RiskStatus.FRAUD)
        )
    )

    settings = get_settings()
    latest_metric = (
        db.query(models.ModelMetric)
        .filter(models.ModelMetric.model_type == settings.MODEL_TYPE)
        .order_by(models.ModelMetric.trained_at.desc())
        .first()
    )
    if not latest_metric:
        latest_metric = (
            db.query(models.ModelMetric)
            .order_by(models.ModelMetric.trained_at.desc())
            .first()
        )
    accuracy = float(latest_metric.accuracy) if latest_metric else 0.94

    return schemas.DashboardSummary(
        total_transactions=total_transactions,
        suspicious_transactions=suspicious_transactions,
        accuracy=accuracy,
        total_amount=round(total_amount, 2),
        fraud_amount=round(fraud_amount, 2),
    )


def get_fraud_trends(db: Session) -> List[schemas.FraudTrendPoint]:
    transactions = (
        db.query(models.Transaction)
        .order_by(models.Transaction.timestamp.asc())
        .all()
    )
    buckets = defaultdict(lambda: {"normal": 0, "suspicious": 0, "fraud": 0})
    for tx in transactions:
        dt = tx.timestamp or datetime.utcnow()
        date_key = dt.strftime("%Y-%m-%d")
        if tx.status == models.RiskStatus.FRAUD:
            buckets[date_key]["fraud"] += 1
        elif tx.status == models.RiskStatus.REVIEW:
            buckets[date_key]["suspicious"] += 1
        else:
            buckets[date_key]["normal"] += 1

    return [
        schemas.FraudTrendPoint(
            date=date_key,
            normal=counts["normal"],
            suspicious=counts["suspicious"],
            fraud=counts["fraud"],
        )
        for date_key, counts in sorted(buckets.items())
    ]


def get_risk_distribution(db: Session) -> List[schemas.RiskDistributionPoint]:
    transactions = db.query(models.Transaction).all()
    normal = sum(1 for tx in transactions if tx.status == models.RiskStatus.NORMAL)
    review = sum(1 for tx in transactions if tx.status == models.RiskStatus.REVIEW)
    fraud = sum(1 for tx in transactions if tx.status == models.RiskStatus.FRAUD)
    return [
        schemas.RiskDistributionPoint(label="Normal", value=normal),
        schemas.RiskDistributionPoint(label="Review", value=review),
        schemas.RiskDistributionPoint(label="Fraud", value=fraud),
    ]


def get_model_performance(db: Session) -> List[schemas.ModelPerformance]:
    metrics = (
        db.query(models.ModelMetric)
        .order_by(models.ModelMetric.trained_at.desc())
        .all()
    )
    seen_types = set()
    latest_per_type: List[schemas.ModelPerformance] = []
    for m in metrics:
        if m.model_type not in seen_types:
            seen_types.add(m.model_type)
            latest_per_type.append(
                schemas.ModelPerformance(
                    model_type=m.model_type,
                    accuracy=m.accuracy,
                    precision=m.precision,
                    recall=m.recall,
                    f1_score=m.f1_score,
                    trained_at=m.trained_at,
                )
            )
    return latest_per_type
