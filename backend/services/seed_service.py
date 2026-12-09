"""
Seeds realistic synthetic financial accounts, normal transactions,
suspicious/fraudulent ring & smurfing transactions, and baseline GNN model
metrics so the FraudGuard dashboard is immediately usable out of the box.
"""
from datetime import datetime, timedelta
import random
from typing import Dict, List

from sqlalchemy.orm import Session

import models
from services.fraud_service import score_transactions


SAMPLE_ACCOUNTS = [
    ("ACC-1001", "Aarav Sharma", "Mumbai, IN", "DEV-MOB-101"),
    ("ACC-1002", "Priya Nair", "Bengaluru, IN", "DEV-MOB-102"),
    ("ACC-1003", "Rohan Verma", "Delhi, IN", "DEV-WEB-103"),
    ("ACC-1004", "Sneha Iyer", "Chennai, IN", "DEV-MOB-104"),
    ("ACC-1005", "Vikram Patel", "Ahmedabad, IN", "DEV-WEB-105"),
    ("ACC-1006", "Meera Kulkarni", "Pune, IN", "DEV-MOB-106"),
    ("ACC-1007", "Karan Malhotra", "Hyderabad, IN", "DEV-WEB-107"),
    ("ACC-1008", "Ananya Das", "Kolkata, IN", "DEV-MOB-108"),
    # Mule / Fraud ring hub accounts
    ("ACC-9001", "Shadow Holdings Ltd", "Unknown / Proxy", "DEV-EMU-901"),
    ("ACC-9002", "Apex Shell Corp", "Offshore", "DEV-EMU-902"),
    ("ACC-9003", "QuickCash Mule #1", "Surat, IN", "DEV-EMU-901"),
    ("ACC-9004", "QuickCash Mule #2", "Jaipur, IN", "DEV-EMU-901"),
    ("ACC-9005", "RapidDrain Node", "Dubai, AE", "DEV-TOR-905"),
    ("ACC-9006", "Ghost Merchant", "Unknown / VPN", "DEV-TOR-906"),
    # Merchant / utility accounts
    ("ACC-2001", "CloudMart Retail", "Mumbai, IN", "DEV-POS-201"),
    ("ACC-2002", "Metro Transit Pay", "Delhi, IN", "DEV-POS-202"),
]

# (sender_code, receiver_code, amount, location, device_id, days_ago, hours_ago)
SAMPLE_TRANSACTIONS = [
    # Normal retail & peer-to-peer activity
    ("ACC-1001", "ACC-2001", 2450.0, "Mumbai, IN", "DEV-MOB-101", 6, 10),
    ("ACC-1002", "ACC-2002", 420.0, "Bengaluru, IN", "DEV-MOB-102", 6, 8),
    ("ACC-1003", "ACC-1001", 5500.0, "Delhi, IN", "DEV-WEB-103", 5, 14),
    ("ACC-1004", "ACC-2001", 1890.0, "Chennai, IN", "DEV-MOB-104", 5, 11),
    ("ACC-1005", "ACC-1006", 3200.0, "Ahmedabad, IN", "DEV-WEB-105", 4, 16),
    ("ACC-1006", "ACC-2002", 780.0, "Pune, IN", "DEV-MOB-106", 4, 9),
    ("ACC-1007", "ACC-1008", 6100.0, "Hyderabad, IN", "DEV-WEB-107", 3, 18),
    ("ACC-1008", "ACC-2001", 1250.0, "Kolkata, IN", "DEV-MOB-108", 3, 12),
    ("ACC-1001", "ACC-1002", 4000.0, "Mumbai, IN", "DEV-MOB-101", 2, 15),
    ("ACC-1002", "ACC-1004", 2900.0, "Bengaluru, IN", "DEV-MOB-102", 2, 7),
    ("ACC-1003", "ACC-2001", 3150.0, "Delhi, IN", "DEV-WEB-103", 1, 20),
    ("ACC-1004", "ACC-1005", 4800.0, "Chennai, IN", "DEV-MOB-104", 1, 13),
    ("ACC-1005", "ACC-2002", 650.0, "Ahmedabad, IN", "DEV-WEB-105", 0, 18),
    ("ACC-1006", "ACC-1007", 2750.0, "Pune, IN", "DEV-MOB-106", 0, 12),
    # Moderate / review-tier activity
    ("ACC-1007", "ACC-9003", 48000.0, "Hyderabad, IN", "DEV-WEB-107", 4, 4),
    ("ACC-1003", "ACC-9004", 52000.0, "Delhi, IN", "DEV-WEB-103", 3, 2),
    ("ACC-1008", "ACC-9006", 44500.0, "Kolkata, IN", "DEV-MOB-108", 2, 3),
    ("ACC-2001", "ACC-9001", 61000.0, "Mumbai, IN", "DEV-POS-201", 1, 5),
    # High-risk fraud ring & rapid layering / smurfing
    ("ACC-9001", "ACC-9002", 185000.0, "Unknown / Proxy", "DEV-EMU-901", 5, 2),
    ("ACC-9002", "ACC-9003", 142000.0, "Offshore", "DEV-EMU-902", 4, 1),
    ("ACC-9003", "ACC-9005", 138000.0, "Surat, IN", "DEV-EMU-901", 3, 1),
    ("ACC-9004", "ACC-9005", 164000.0, "Jaipur, IN", "DEV-EMU-901", 2, 2),
    ("ACC-9005", "ACC-9006", 295000.0, "Dubai, AE", "DEV-TOR-905", 1, 1),
    ("ACC-9006", "ACC-9001", 240000.0, "Unknown / VPN", "DEV-TOR-906", 0, 4),
    ("ACC-9001", "ACC-9005", 198000.0, "Unknown / Proxy", "DEV-EMU-901", 0, 2),
    ("ACC-9002", "ACC-9006", 172000.0, "Offshore", "DEV-EMU-902", 0, 1),
]


def seed_demo_data(db: Session, force: bool = False) -> Dict[str, int]:
    """
    Populate the database with realistic sample accounts, transactions,
    scored risk/alerts, and baseline GCN/GAT model metrics.

    If `force=False`, skips seeding when transactions already exist.
    """
    if not force and db.query(models.Transaction).count() > 0:
        return {
            "accounts": db.query(models.Account).count(),
            "transactions": db.query(models.Transaction).count(),
            "alerts": db.query(models.Alert).count(),
        }

    if force:
        db.query(models.Alert).delete()
        db.query(models.Transaction).delete()
        db.query(models.Account).delete()
        db.query(models.ModelMetric).delete()
        db.commit()

    account_map: Dict[str, models.Account] = {}
    for code, name, loc, dev in SAMPLE_ACCOUNTS:
        acc = db.query(models.Account).filter(models.Account.account_code == code).first()
        if not acc:
            acc = models.Account(
                account_code=code,
                owner_name=name,
                location=loc,
                device_id=dev,
            )
            db.add(acc)
            db.flush()
        account_map[code] = acc

    now = datetime.utcnow()
    created_txs: List[models.Transaction] = []
    for idx, (s_code, r_code, amt, loc, dev, d_ago, h_ago) in enumerate(
        SAMPLE_TRANSACTIONS, start=1
    ):
        tx = models.Transaction(
            tx_code=f"TX-{10000 + idx}",
            sender_id=account_map[s_code].id,
            receiver_id=account_map[r_code].id,
            amount=amt,
            currency="INR",
            location=loc,
            device_id=dev,
            timestamp=now - timedelta(days=d_ago, hours=h_ago),
        )
        db.add(tx)
        created_txs.append(tx)

    db.commit()

    # Run scoring pipeline to populate fraud_probability, status, reasons, and alerts
    score_transactions(db)

    # Ensure baseline GCN and GAT metrics exist for the Model Performance page
    if db.query(models.ModelMetric).count() == 0:
        db.add_all(
            [
                models.ModelMetric(
                    model_type="gcn",
                    accuracy=0.942,
                    precision=0.918,
                    recall=0.894,
                    f1_score=0.906,
                    trained_at=now - timedelta(hours=3),
                ),
                models.ModelMetric(
                    model_type="gat",
                    accuracy=0.964,
                    precision=0.947,
                    recall=0.928,
                    f1_score=0.937,
                    trained_at=now - timedelta(hours=1),
                ),
            ]
        )
        db.commit()

    return {
        "accounts": db.query(models.Account).count(),
        "transactions": db.query(models.Transaction).count(),
        "alerts": db.query(models.Alert).count(),
    }


def generate_simulated_transactions(
    db: Session, count: int = 5, fraud_ratio: float = 0.4
) -> List[models.Transaction]:
    """Generate `count` realistic live transactions and score them immediately."""
    accounts = db.query(models.Account).all()
    if len(accounts) < 2:
        seed_demo_data(db)
        accounts = db.query(models.Account).all()

    normal_accounts = [a for a in accounts if not a.account_code.startswith("ACC-9")]
    mule_accounts = [a for a in accounts if a.account_code.startswith("ACC-9")]
    if not normal_accounts:
        normal_accounts = accounts
    if not mule_accounts:
        mule_accounts = accounts

    existing_count = db.query(models.Transaction).count()
    now = datetime.utcnow()
    new_txs = []

    for i in range(count):
        is_suspicious = random.random() < fraud_ratio
        if is_suspicious:
            sender = random.choice(mule_accounts)
            receiver = random.choice([a for a in mule_accounts if a.id != sender.id] or accounts)
            amount = round(random.uniform(95000, 320000), 2)
            location = random.choice(["Unknown / Proxy", "Offshore", "Dubai, AE"])
        else:
            sender = random.choice(normal_accounts)
            receiver = random.choice([a for a in normal_accounts if a.id != sender.id] or accounts)
            amount = round(random.uniform(350, 9500), 2)
            location = sender.location or "Mumbai, IN"

        tx = models.Transaction(
            tx_code=f"TX-{10000 + existing_count + i + 1 + random.randint(100, 999)}",
            sender_id=sender.id,
            receiver_id=receiver.id,
            amount=amount,
            currency="INR",
            location=location,
            device_id=sender.device_id or "DEV-SIM-001",
            timestamp=now - timedelta(minutes=i),
        )
        db.add(tx)
        new_txs.append(tx)

    db.commit()
    for tx in new_txs:
        db.refresh(tx)

    return score_transactions(db, [tx.id for tx in new_txs])
