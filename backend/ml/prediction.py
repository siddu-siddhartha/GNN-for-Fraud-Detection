"""
Fraud prediction entrypoint used by the API.

Tries to load a trained GCN/GAT checkpoint (produced by `train.py`) and
run real GNN inference. If torch/torch_geometric are not installed, or no
checkpoint has been trained yet, it transparently falls back to an
explainable heuristic scorer so the product still works end-to-end.
"""
import os
from typing import List, Sequence, Tuple

import numpy as np

from ml.preprocessing import (
    build_edge_index,
    build_transaction_graph,
    compute_node_features,
)

try:
    import torch

    TORCH_AVAILABLE = True
except ImportError:  # pragma: no cover
    TORCH_AVAILABLE = False

CHECKPOINT_DIR = os.path.join(os.path.dirname(__file__), "checkpoints")


class FraudPredictor:
    """
    Wraps whichever backend is available (GCN/GAT checkpoint or heuristic)
    behind a single `.predict_all(transactions)` interface.
    """

    def __init__(self, model_type: str = "gcn"):
        self.model_type = model_type
        self.model = None
        self.using_gnn = False
        self._try_load_model()

    def _checkpoint_path(self) -> str:
        return os.path.join(CHECKPOINT_DIR, f"{self.model_type}_fraud.pt")

    def _try_load_model(self):
        if not TORCH_AVAILABLE:
            return
        path = self._checkpoint_path()
        if not os.path.exists(path):
            return
        try:
            if self.model_type == "gat":
                from ml.gat_model import GATFraudDetector

                checkpoint = torch.load(path, map_location="cpu")
                model = GATFraudDetector(in_channels=checkpoint["in_channels"])
            else:
                from ml.gcn_model import GCNFraudDetector

                checkpoint = torch.load(path, map_location="cpu")
                model = GCNFraudDetector(in_channels=checkpoint["in_channels"])
            model.load_state_dict(checkpoint["state_dict"])
            model.eval()
            self.model = model
            self.using_gnn = True
        except Exception:  # noqa: BLE001
            self.model = None
            self.using_gnn = False

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------
    def predict_all(
        self, transactions: Sequence
    ) -> List[Tuple[int, float, List[str]]]:
        """
        Score every transaction in `transactions`.

        Returns a list of tuples: (transaction_id, fraud_probability, reasons)
        """
        if not transactions:
            return []

        graph = build_transaction_graph(transactions)
        nodes, features = compute_node_features(graph, transactions)

        if self.using_gnn and self.model is not None:
            return self._predict_with_gnn(transactions, graph, nodes, features)
        return self._predict_heuristic(transactions, graph, nodes, features)

    # ------------------------------------------------------------------
    # GNN inference path
    # ------------------------------------------------------------------
    def _predict_with_gnn(self, transactions, graph, nodes, features):
        edge_index = build_edge_index(graph, nodes)
        node_index = {n: i for i, n in enumerate(nodes)}

        x = torch.tensor(features, dtype=torch.float)
        ei = torch.tensor(edge_index, dtype=torch.long)

        with torch.no_grad():
            embeddings, logits = self.model(x, ei)
            node_probs = torch.sigmoid(logits).numpy()

        results = []
        for tx in transactions:
            s_idx = node_index[tx.sender.account_code]
            r_idx = node_index[tx.receiver.account_code]
            # Edge/transaction risk = combination of both endpoint risks.
            prob = float(max(node_probs[s_idx], node_probs[r_idx]))
            reasons = self._explain(tx, graph, prob)
            results.append((tx.id, prob, reasons))
        return results

    # ------------------------------------------------------------------
    # Heuristic fallback path (no torch / no trained checkpoint yet)
    # ------------------------------------------------------------------
    def _predict_heuristic(self, transactions, graph, nodes, features):
        amounts = np.array([tx.amount for tx in transactions], dtype=np.float32)
        mean_amt = amounts.mean() if len(amounts) else 0.0
        std_amt = amounts.std() if len(amounts) else 1.0
        std_amt = std_amt if std_amt > 1e-6 else 1.0

        node_index = {n: i for i, n in enumerate(nodes)}
        # Degree-based "hub" risk: accounts connected to many others score higher.
        degrees = np.array(
            [graph.in_degree(n) + graph.out_degree(n) for n in nodes], dtype=np.float32
        )
        max_deg = degrees.max() if len(degrees) else 1.0
        max_deg = max_deg if max_deg > 0 else 1.0
        degree_risk = degrees / max_deg

        results = []
        for tx in transactions:
            amount_z = (tx.amount - mean_amt) / std_amt
            amount_risk = 1 / (1 + np.exp(-amount_z))  # sigmoid squashed z-score

            s_idx = node_index[tx.sender.account_code]
            r_idx = node_index[tx.receiver.account_code]
            structural_risk = max(degree_risk[s_idx], degree_risk[r_idx])

            prob = float(np.clip(0.6 * amount_risk + 0.4 * structural_risk, 0.0, 1.0))
            reasons = self._explain(tx, graph, prob, amount_z=amount_z)
            results.append((tx.id, prob, reasons))
        return results

    # ------------------------------------------------------------------
    # Explanation helper (used by the "Why was it flagged?" panel)
    # ------------------------------------------------------------------
    @staticmethod
    def _explain(tx, graph, prob: float, amount_z: float = None) -> List[str]:
        reasons = []
        s, r = tx.sender.account_code, tx.receiver.account_code

        if amount_z is not None and amount_z > 1.5:
            reasons.append("Unusual transaction amount compared to typical activity")

        s_degree = graph.in_degree(s) + graph.out_degree(s)
        r_degree = graph.in_degree(r) + graph.out_degree(r)
        if r_degree >= 4:
            reasons.append("Receiver account has suspicious account connections")
        if s_degree >= 4:
            reasons.append("Sender account shows unusual transaction pattern")

        if prob >= 0.75:
            reasons.append("High-risk neighboring accounts detected in the graph")
        elif prob >= 0.5:
            reasons.append("Moderate risk signals detected, recommended for review")

        if not reasons:
            reasons.append("No significant risk indicators found")

        return reasons


_predictor_cache = {}


def get_predictor(model_type: str = "gcn") -> FraudPredictor:
    """Cached predictor factory so the model/checkpoint is loaded only once."""
    if model_type not in _predictor_cache:
        _predictor_cache[model_type] = FraudPredictor(model_type=model_type)
    return _predictor_cache[model_type]
