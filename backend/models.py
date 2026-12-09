"""
SQLAlchemy ORM models: Accounts (graph nodes), Transactions (graph edges),
Alerts, and ModelMetric (for the Model performance page).
"""
import enum
from datetime import datetime

from sqlalchemy import (
    Column,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from database import Base


class RiskStatus(str, enum.Enum):
    NORMAL = "normal"
    REVIEW = "review"
    FRAUD = "fraud"


class Account(Base):
    """A node in the transaction graph (user / bank account)."""

    __tablename__ = "accounts"

    id = Column(Integer, primary_key=True, index=True)
    account_code = Column(String(32), unique=True, index=True, nullable=False)
    owner_name = Column(String(128), nullable=True)
    location = Column(String(128), nullable=True)
    device_id = Column(String(64), nullable=True)
    risk_score = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.utcnow)

    sent_transactions = relationship(
        "Transaction",
        foreign_keys="Transaction.sender_id",
        back_populates="sender",
    )
    received_transactions = relationship(
        "Transaction",
        foreign_keys="Transaction.receiver_id",
        back_populates="receiver",
    )


class Transaction(Base):
    """An edge in the transaction graph (money movement between accounts)."""

    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    tx_code = Column(String(32), unique=True, index=True, nullable=False)
    sender_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    receiver_id = Column(Integer, ForeignKey("accounts.id"), nullable=False)
    amount = Column(Float, nullable=False)
    currency = Column(String(8), default="INR")
    location = Column(String(128), nullable=True)
    device_id = Column(String(64), nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)

    fraud_probability = Column(Float, default=0.0)
    status = Column(Enum(RiskStatus), default=RiskStatus.NORMAL)
    reasons = Column(Text, nullable=True)  # JSON-encoded list of explanation strings

    sender = relationship(
        "Account", foreign_keys=[sender_id], back_populates="sent_transactions"
    )
    receiver = relationship(
        "Account", foreign_keys=[receiver_id], back_populates="received_transactions"
    )


class Alert(Base):
    """A raised alert for a suspicious/fraudulent transaction."""

    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    transaction_id = Column(Integer, ForeignKey("transactions.id"), nullable=False)
    severity = Column(String(16), default="medium")  # low / medium / high
    message = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    resolved = Column(Integer, default=0)  # 0 = open, 1 = resolved

    transaction = relationship("Transaction")


class ModelMetric(Base):
    """Stores training/evaluation metrics for the Model performance page."""

    __tablename__ = "model_metrics"

    id = Column(Integer, primary_key=True, index=True)
    model_type = Column(String(16), default="gcn")  # gcn / gat
    accuracy = Column(Float, default=0.0)
    precision = Column(Float, default=0.0)
    recall = Column(Float, default=0.0)
    f1_score = Column(Float, default=0.0)
    trained_at = Column(DateTime, default=datetime.utcnow)
