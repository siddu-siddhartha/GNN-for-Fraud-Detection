"""
Orchestrates the fraud-scoring pipeline: pulls transactions from the DB,
runs them through the GNN predictor (ml/prediction.py), persists the
resulting fraud_probability/status/reasons, and raises Alerts for
high-risk transactions.
"""
import json
from typing import List, Optional

from sqlalchemy.orm import Session

import models
from config import get_settings
from ml.prediction import get_predictor

settings = get_settings()


def _status_from_probability(prob: float) -> models.RiskStatus:
    if prob >= settings.FRAUD_THRESHOLD:
        return models.RiskStatus.FRAUD
    if prob >= settings.REVIEW_THRESHOLD:
        return models.RiskStatus.REVIEW
    return models.RiskStatus.NORMAL


def score_transactions(
    db: Session, transaction_ids: Optional[List[int]] = None
) -> List[models.Transaction]:
    """
    Score either all transactions (default) or a specific subset by id,
    using the whole transaction graph as context. Persists results and
    creates Alert rows for anything flagged as review/fraud.
    """
    query = db.query(models.Transaction)
    all_transactions = query.all()
    if not all_transactions:
        return []

    predictor = get_predictor(settings.MODEL_TYPE)
    results = predictor.predict_all(all_transactions)

    target_ids = set(transaction_ids) if transaction_ids else None
    tx_by_id = {tx.id: tx for tx in all_transactions}
    updated = []

    for tx_id, prob, reasons in results:
        if target_ids is not None and tx_id not in target_ids:
            continue
        tx = tx_by_id[tx_id]
        tx.fraud_probability = prob
        tx.status = _status_from_probability(prob)
        tx.reasons = json.dumps(reasons)
        db.add(tx)
        updated.append(tx)

        if tx.status in (models.RiskStatus.FRAUD, models.RiskStatus.REVIEW):
            existing = (
                db.query(models.Alert)
                .filter(models.Alert.transaction_id == tx.id)
                .first()
            )
            severity = "high" if tx.status == models.RiskStatus.FRAUD else "medium"
            message = f"Transaction {tx.tx_code} flagged with {prob:.0%} fraud risk"
            if existing:
                existing.severity = severity
                existing.message = message
                db.add(existing)
            else:
                db.add(
                    models.Alert(
                        transaction_id=tx.id,
                        severity=severity,
                        message=message,
                    )
                )

    # Recompute per-account aggregate risk score for the graph view.
    _recompute_account_risk(db, all_transactions)

    db.commit()
    for tx in updated:
        db.refresh(tx)
    return updated


def _recompute_account_risk(db: Session, transactions: List[models.Transaction]):
    account_scores = {}
    for tx in transactions:
        account_scores.setdefault(tx.sender_id, []).append(tx.fraud_probability or 0.0)
        account_scores.setdefault(tx.receiver_id, []).append(tx.fraud_probability or 0.0)

    accounts = db.query(models.Account).all()
    for acc in accounts:
        scores = account_scores.get(acc.id, [])
        acc.risk_score = max(scores) if scores else 0.0
        db.add(acc)


def get_transaction_reasons(tx: models.Transaction) -> List[str]:
    if not tx.reasons:
        return []
    try:
        return json.loads(tx.reasons)
    except (TypeError, ValueError):
        return []
