"""
Transaction routes: list, inspect, create + score, batch re-score, and simulate.
"""
from datetime import datetime
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db
from services.fraud_service import get_transaction_reasons, score_transactions
from services.seed_service import generate_simulated_transactions

router = APIRouter(prefix="/api/transactions", tags=["Transactions"])


def _to_transaction_detail(tx: models.Transaction) -> schemas.TransactionDetail:
    return schemas.TransactionDetail(
        id=tx.id,
        tx_code=tx.tx_code,
        sender_id=tx.sender_id,
        receiver_id=tx.receiver_id,
        amount=tx.amount,
        currency=tx.currency,
        location=tx.location,
        device_id=tx.device_id,
        timestamp=tx.timestamp,
        fraud_probability=tx.fraud_probability or 0.0,
        status=tx.status,
        sender_code=tx.sender.account_code,
        receiver_code=tx.receiver.account_code,
        reasons=get_transaction_reasons(tx),
    )


def _get_or_create_account(
    db: Session,
    account_code: str,
    location: Optional[str] = None,
    device_id: Optional[str] = None,
) -> models.Account:
    acc = (
        db.query(models.Account)
        .filter(models.Account.account_code == account_code)
        .first()
    )
    if acc:
        return acc
    acc = models.Account(
        account_code=account_code,
        owner_name=f"Account {account_code}",
        location=location,
        device_id=device_id,
    )
    db.add(acc)
    db.flush()
    return acc


@router.get("", response_model=List[schemas.TransactionDetail])
def list_transactions(
    status: Optional[schemas.RiskStatus] = Query(default=None),
    search: Optional[str] = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """List transactions ordered newest-first with optional status and text search."""
    transactions = (
        db.query(models.Transaction)
        .order_by(models.Transaction.timestamp.desc(), models.Transaction.id.desc())
        .all()
    )

    filtered = []
    search_lower = search.strip().lower() if search else None
    for tx in transactions:
        if status is not None and tx.status.value != status.value:
            continue
        if search_lower:
            haystack = " ".join(
                filter(
                    None,
                    [
                        tx.tx_code,
                        tx.sender.account_code,
                        tx.receiver.account_code,
                        tx.location,
                        tx.device_id,
                    ],
                )
            ).lower()
            if search_lower not in haystack:
                continue
        filtered.append(tx)

    return [_to_transaction_detail(tx) for tx in filtered[skip : skip + limit]]


@router.get("/{tx_identifier}", response_model=schemas.TransactionDetail)
def get_transaction(tx_identifier: str, db: Session = Depends(get_db)):
    """Fetch a single transaction by tx_code (e.g. TX-10001) or numeric ID."""
    tx = (
        db.query(models.Transaction)
        .filter(models.Transaction.tx_code == tx_identifier)
        .first()
    )
    if not tx and tx_identifier.isdigit():
        tx = (
            db.query(models.Transaction)
            .filter(models.Transaction.id == int(tx_identifier))
            .first()
        )
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return _to_transaction_detail(tx)


@router.post("", response_model=schemas.TransactionDetail, status_code=201)
def create_transaction(payload: schemas.TransactionCreate, db: Session = Depends(get_db)):
    """Create a transaction, run GNN/heuristic scoring, and return full details."""
    if payload.sender_code == payload.receiver_code:
        raise HTTPException(
            status_code=400, detail="Sender and receiver accounts must be different"
        )

    sender = _get_or_create_account(
        db, payload.sender_code.strip(), payload.location, payload.device_id
    )
    receiver = _get_or_create_account(
        db, payload.receiver_code.strip(), payload.location, None
    )

    tx_code = f"TX-{uuid.uuid4().hex[:6].upper()}"
    tx = models.Transaction(
        tx_code=tx_code,
        sender_id=sender.id,
        receiver_id=receiver.id,
        amount=payload.amount,
        currency=payload.currency,
        location=payload.location,
        device_id=payload.device_id,
        timestamp=datetime.utcnow(),
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)

    scored = score_transactions(db, [tx.id])
    return _to_transaction_detail(scored[0] if scored else tx)


@router.post("/predict", response_model=List[schemas.TransactionPredictionResult])
def rescore_all_transactions(db: Session = Depends(get_db)):
    """Re-score every transaction in the database using the active GNN/heuristic model."""
    updated = score_transactions(db)
    return [
        schemas.TransactionPredictionResult(
            tx_code=tx.tx_code,
            fraud_probability=tx.fraud_probability or 0.0,
            status=tx.status,
            reasons=get_transaction_reasons(tx),
        )
        for tx in updated
    ]


@router.post("/simulate", response_model=List[schemas.TransactionDetail])
def simulate_transactions(
    payload: schemas.SimulateRequest = schemas.SimulateRequest(),
    db: Session = Depends(get_db),
):
    """Generate and immediately score simulated live transactions."""
    created = generate_simulated_transactions(
        db, count=payload.count, fraud_ratio=payload.fraud_ratio
    )
    return [_to_transaction_detail(tx) for tx in created]
