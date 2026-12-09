"""
Training script for GCN and GAT fraud detection models.

Produces checkpoints in `backend/ml/checkpoints/{model_type}_fraud.pt`
compatible with `ml/prediction.py`, and records evaluation metrics in the
`model_metrics` table.

Usage (requires torch + torch_geometric):
    python -m ml.train --model all --epochs 100
"""
import argparse
from dataclasses import dataclass
from datetime import datetime
import os
import random
import sys
from typing import List, Tuple

import numpy as np

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from ml.preprocessing import build_edge_index, build_transaction_graph, compute_node_features

try:
    import torch
    from torch import nn

    TORCH_AVAILABLE = True
except ImportError:
    TORCH_AVAILABLE = False

CHECKPOINT_DIR = os.path.join(os.path.dirname(__file__), "checkpoints")


@dataclass
class _AccountStub:
    account_code: str


@dataclass
class _TxStub:
    id: int
    tx_code: str
    sender: _AccountStub
    receiver: _AccountStub
    amount: float


def _generate_synthetic_dataset(
    num_normal: int = 80, num_fraud_rings: int = 6, seed: int = 42
) -> Tuple[List[_TxStub], set]:
    """Generate a synthetic graph with normal commerce + dense fraud rings."""
    rng = random.Random(seed)
    txs: List[_TxStub] = []
    fraud_accounts = set()
    tx_id = 1

    normal_accs = [_AccountStub(f"NORM-{i:03d}") for i in range(num_normal)]
    for _ in range(num_normal * 3):
        s, r = rng.sample(normal_accs, 2)
        txs.append(
            _TxStub(
                id=tx_id,
                tx_code=f"SYN-{tx_id}",
                sender=s,
                receiver=r,
                amount=round(rng.uniform(200.0, 9500.0), 2),
            )
        )
        tx_id += 1

    # Add tightly coupled fraud rings with high-value circular/fan-in transfers
    for ring_idx in range(num_fraud_rings):
        ring_size = rng.randint(4, 6)
        ring_accs = [_AccountStub(f"RING{ring_idx}-{j}") for j in range(ring_size)]
        for acc in ring_accs:
            fraud_accounts.add(acc.account_code)
        for i in range(ring_size):
            s = ring_accs[i]
            r = ring_accs[(i + 1) % ring_size]
            txs.append(
                _TxStub(
                    id=tx_id,
                    tx_code=f"SYN-{tx_id}",
                    sender=s,
                    receiver=r,
                    amount=round(rng.uniform(95000.0, 310000.0), 2),
                )
            )
            tx_id += 1
            # Extra cross-links inside the ring
            other = ring_accs[(i + 2) % ring_size]
            txs.append(
                _TxStub(
                    id=tx_id,
                    tx_code=f"SYN-{tx_id}",
                    sender=s,
                    receiver=other,
                    amount=round(rng.uniform(80000.0, 260000.0), 2),
                )
            )
            tx_id += 1

    return txs, fraud_accounts


def _compute_classification_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict:
    tp = float(np.sum((y_true == 1) & (y_pred == 1)))
    fp = float(np.sum((y_true == 0) & (y_pred == 1)))
    fn = float(np.sum((y_true == 1) & (y_pred == 0)))
    tn = float(np.sum((y_true == 0) & (y_pred == 0)))

    total = max(tp + fp + fn + tn, 1.0)
    accuracy = (tp + tn) / total
    precision = tp / max(tp + fp, 1.0)
    recall = tp / max(tp + fn, 1.0)
    f1 = (2 * precision * recall) / max(precision + recall, 1e-8)
    return {
        "accuracy": round(accuracy, 4),
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1_score": round(f1, 4),
    }


def train_model(model_type: str, epochs: int = 100, lr: float = 0.01, seed: int = 42) -> dict:
    if not TORCH_AVAILABLE:
        raise RuntimeError(
            "PyTorch and torch_geometric are not installed in this Python environment. "
            "Install them (see backend/requirements.txt) to train GNN checkpoints."
        )

    torch.manual_seed(seed)
    np.random.seed(seed)

    txs, fraud_accounts = _generate_synthetic_dataset(seed=seed)
    graph = build_transaction_graph(txs)
    nodes, features = compute_node_features(graph, txs)
    edge_index = build_edge_index(graph, nodes)

    labels = np.array([1.0 if n in fraud_accounts else 0.0 for n in nodes], dtype=np.float32)
    x = torch.tensor(features, dtype=torch.float)
    ei = torch.tensor(edge_index, dtype=torch.long)
    y = torch.tensor(labels, dtype=torch.float)

    num_nodes = len(nodes)
    perm = torch.randperm(num_nodes)
    split = int(0.75 * num_nodes)
    train_mask = torch.zeros(num_nodes, dtype=torch.bool)
    val_mask = torch.zeros(num_nodes, dtype=torch.bool)
    train_mask[perm[:split]] = True
    val_mask[perm[split:]] = True

    if model_type == "gat":
        from ml.gat_model import GATFraudDetector

        model = GATFraudDetector(in_channels=features.shape[1])
    else:
        from ml.gcn_model import GCNFraudDetector

        model = GCNFraudDetector(in_channels=features.shape[1])

    pos_weight = torch.tensor([max((y == 0).sum().item() / max((y == 1).sum().item(), 1), 1.0)])
    criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight)
    optimizer = torch.optim.Adam(model.parameters(), lr=lr, weight_decay=5e-4)

    for _ in range(epochs):
        model.train()
        optimizer.zero_grad()
        _, logits = model(x, ei)
        loss = criterion(logits[train_mask], y[train_mask])
        loss.backward()
        optimizer.step()

    model.eval()
    with torch.no_grad():
        _, logits = model(x, ei)
        probs = torch.sigmoid(logits[val_mask]).numpy()
        preds = (probs >= 0.5).astype(np.float32)
        metrics = _compute_classification_metrics(labels[val_mask.numpy()], preds)

    os.makedirs(CHECKPOINT_DIR, exist_ok=True)
    ckpt_path = os.path.join(CHECKPOINT_DIR, f"{model_type}_fraud.pt")
    torch.save(
        {
            "in_channels": features.shape[1],
            "state_dict": model.state_dict(),
            "metrics": metrics,
            "trained_at": datetime.utcnow().isoformat(),
        },
        ckpt_path,
    )
    print(f"[{model_type.upper()}] Saved checkpoint to {ckpt_path} | metrics={metrics}")

    # Persist evaluation metrics to DB if available
    try:
        import models
        from database import SessionLocal, init_db

        init_db()
        db = SessionLocal()
        try:
            db.add(
                models.ModelMetric(
                    model_type=model_type,
                    accuracy=metrics["accuracy"],
                    precision=metrics["precision"],
                    recall=metrics["recall"],
                    f1_score=metrics["f1_score"],
                    trained_at=datetime.utcnow(),
                )
            )
            db.commit()
        finally:
            db.close()
    except Exception as exc:  # noqa: BLE001
        print(f"Note: could not record metrics to DB ({exc})")

    return metrics


def main():
    parser = argparse.ArgumentParser(description="Train FraudGuard GNN model(s)")
    parser.add_argument("--model", choices=["gcn", "gat", "all"], default="all")
    parser.add_argument("--epochs", type=int, default=100)
    parser.add_argument("--lr", type=float, default=0.01)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    targets = ["gcn", "gat"] if args.model == "all" else [args.model]
    for target in targets:
        train_model(target, epochs=args.epochs, lr=args.lr, seed=args.seed)


if __name__ == "__main__":
    main()
