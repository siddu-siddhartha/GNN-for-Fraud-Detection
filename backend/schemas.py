"""
Pydantic schemas used for request/response validation across the API.
"""
from datetime import datetime
from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class RiskStatus(str, Enum):
    NORMAL = "normal"
    REVIEW = "review"
    FRAUD = "fraud"


# ---------------------------------------------------------------------------
# Account
# ---------------------------------------------------------------------------
class AccountBase(BaseModel):
    account_code: str
    owner_name: Optional[str] = None
    location: Optional[str] = None
    device_id: Optional[str] = None


class AccountCreate(AccountBase):
    pass


class AccountOut(AccountBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    risk_score: float
    created_at: datetime


# ---------------------------------------------------------------------------
# Transaction
# ---------------------------------------------------------------------------
class TransactionCreate(BaseModel):
    sender_code: str = Field(..., description="Account code of the sender")
    receiver_code: str = Field(..., description="Account code of the receiver")
    amount: float = Field(..., gt=0)
    currency: str = "INR"
    location: Optional[str] = None
    device_id: Optional[str] = None


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tx_code: str
    sender_id: int
    receiver_id: int
    amount: float
    currency: str
    location: Optional[str] = None
    device_id: Optional[str] = None
    timestamp: datetime
    fraud_probability: float
    status: RiskStatus


class TransactionDetail(TransactionOut):
    sender_code: str
    receiver_code: str
    reasons: List[str] = []


class TransactionPredictionResult(BaseModel):
    tx_code: str
    fraud_probability: float
    status: RiskStatus
    reasons: List[str]


# ---------------------------------------------------------------------------
# Alerts
# ---------------------------------------------------------------------------
class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    transaction_id: int
    severity: str
    message: Optional[str] = None
    created_at: datetime
    resolved: int


class AlertDetail(AlertOut):
    tx_code: str
    sender_code: str
    receiver_code: str
    amount: float
    fraud_probability: float
    status: RiskStatus


# ---------------------------------------------------------------------------
# Graph
# ---------------------------------------------------------------------------
class GraphNode(BaseModel):
    id: str
    label: str
    risk_score: float = 0.0
    group: str = "account"


class GraphEdge(BaseModel):
    source: str
    target: str
    tx_code: str
    amount: float
    fraud_probability: float
    status: RiskStatus


class GraphResponse(BaseModel):
    nodes: List[GraphNode]
    edges: List[GraphEdge]


# ---------------------------------------------------------------------------
# Analytics / Dashboard
# ---------------------------------------------------------------------------
class DashboardSummary(BaseModel):
    total_transactions: int
    suspicious_transactions: int
    accuracy: float
    total_amount: float
    fraud_amount: float


class FraudTrendPoint(BaseModel):
    date: str
    normal: int
    suspicious: int
    fraud: int


class RiskDistributionPoint(BaseModel):
    label: str
    value: int


class ModelPerformance(BaseModel):
    model_type: str
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    trained_at: datetime


class ModelSwitchRequest(BaseModel):
    model_type: str = Field(..., pattern="^(gcn|gat)$")


class SimulateRequest(BaseModel):
    count: int = Field(default=5, ge=1, le=50)
    fraud_ratio: float = Field(default=0.4, ge=0.0, le=1.0)
