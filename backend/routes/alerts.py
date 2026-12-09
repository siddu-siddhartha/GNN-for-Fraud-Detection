"""
Alert management routes: list raised fraud/review alerts and resolve/reopen them.
"""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/alerts", tags=["Alerts"])


def _to_alert_detail(alert: models.Alert) -> schemas.AlertDetail:
    tx = alert.transaction
    return schemas.AlertDetail(
        id=alert.id,
        transaction_id=alert.transaction_id,
        severity=alert.severity,
        message=alert.message,
        created_at=alert.created_at,
        resolved=alert.resolved,
        tx_code=tx.tx_code,
        sender_code=tx.sender.account_code,
        receiver_code=tx.receiver.account_code,
        amount=tx.amount,
        fraud_probability=tx.fraud_probability or 0.0,
        status=tx.status,
    )


@router.get("", response_model=List[schemas.AlertDetail])
def list_alerts(
    resolved: Optional[int] = Query(default=None, ge=0, le=1),
    severity: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(models.Alert)
    if resolved is not None:
        query = query.filter(models.Alert.resolved == resolved)
    if severity:
        query = query.filter(models.Alert.severity == severity.lower())
    alerts = query.order_by(models.Alert.resolved.asc(), models.Alert.created_at.desc()).all()
    return [_to_alert_detail(a) for a in alerts]


@router.patch("/{alert_id}/resolve", response_model=schemas.AlertDetail)
def toggle_resolve_alert(alert_id: int, db: Session = Depends(get_db)):
    alert = db.query(models.Alert).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.resolved = 0 if alert.resolved == 1 else 1
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return _to_alert_detail(alert)
