"""
Account routes: list accounts, register accounts, and inspect individual accounts.
"""
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

import models
import schemas
from database import get_db

router = APIRouter(prefix="/api/accounts", tags=["Accounts"])


@router.get("", response_model=List[schemas.AccountOut])
def list_accounts(db: Session = Depends(get_db)):
    """List all accounts ordered by highest risk score first."""
    return (
        db.query(models.Account)
        .order_by(models.Account.risk_score.desc(), models.Account.account_code.asc())
        .all()
    )


@router.post("", response_model=schemas.AccountOut, status_code=201)
def create_account(payload: schemas.AccountCreate, db: Session = Depends(get_db)):
    existing = (
        db.query(models.Account)
        .filter(models.Account.account_code == payload.account_code)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Account code already exists")
    acc = models.Account(**payload.model_dump())
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return acc


@router.get("/{account_code}", response_model=schemas.AccountOut)
def get_account(account_code: str, db: Session = Depends(get_db)):
    acc = (
        db.query(models.Account)
        .filter(models.Account.account_code == account_code)
        .first()
    )
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found")
    return acc
