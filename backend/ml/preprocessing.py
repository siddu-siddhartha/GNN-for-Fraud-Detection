"""
Feature extraction + graph construction utilities shared by both the
heuristic fallback scorer and the real GCN/GAT models.

Pipeline:
    Transactions (DB rows) -> NetworkX graph -> node feature matrix +
    edge_index -> (optionally) torch_geometric.data.Data
"""
from collections import defaultdict
from typing import Dict, List, Sequence, Tuple

import networkx as nx
import numpy as np

try:
    import torch
    from torch_geometric.data import Data

    TORCH_AVAILABLE = True
except ImportError:  # pragma: no cover
    TORCH_AVAILABLE = False


def build_transaction_graph(transactions: Sequence) -> nx.DiGraph:
    """
    Build a directed multigraph of accounts (nodes) connected by
    transactions (edges). `transactions` is a list of ORM Transaction rows
    (must expose sender.account_code, receiver.account_code, amount, id).
    """
    graph = nx.DiGraph()
    for tx in transactions:
        sender_code = tx.sender.account_code
        receiver_code = tx.receiver.account_code
        graph.add_node(sender_code)
        graph.add_node(receiver_code)
        graph.add_edge(
            sender_code,
            receiver_code,
            tx_id=tx.id,
            tx_code=tx.tx_code,
            amount=tx.amount,
        )
    return graph


def compute_node_features(
    graph: nx.DiGraph, transactions: Sequence
) -> Tuple[List[str], np.ndarray]:
    """
    Compute a simple, explainable feature vector per account node:
        [in_degree, out_degree, total_sent, total_received,
         avg_sent, avg_received, num_unique_counterparties]

    Returns (ordered_node_list, feature_matrix[N, F]).
    """
    nodes = list(graph.nodes())
    node_index = {n: i for i, n in enumerate(nodes)}

    sent_amounts: Dict[str, List[float]] = defaultdict(list)
    received_amounts: Dict[str, List[float]] = defaultdict(list)
    counterparties: Dict[str, set] = defaultdict(set)

    for tx in transactions:
        s, r = tx.sender.account_code, tx.receiver.account_code
        sent_amounts[s].append(tx.amount)
        received_amounts[r].append(tx.amount)
        counterparties[s].add(r)
        counterparties[r].add(s)

    features = np.zeros((len(nodes), 7), dtype=np.float32)
    for node, idx in node_index.items():
        in_deg = graph.in_degree(node)
        out_deg = graph.out_degree(node)
        sent = sent_amounts.get(node, [])
        received = received_amounts.get(node, [])
        features[idx] = [
            in_deg,
            out_deg,
            sum(sent),
            sum(received),
            (sum(sent) / len(sent)) if sent else 0.0,
            (sum(received) / len(received)) if received else 0.0,
            len(counterparties.get(node, set())),
        ]

    # Normalize columns (min-max) for numerical stability.
    col_max = features.max(axis=0)
    col_max[col_max == 0] = 1.0
    features = features / col_max

    return nodes, features


def build_edge_index(graph: nx.DiGraph, nodes: List[str]) -> np.ndarray:
    """Return a (2, E) numpy array of node-index pairs for each edge."""
    node_index = {n: i for i, n in enumerate(nodes)}
    edges = [(node_index[u], node_index[v]) for u, v in graph.edges()]
    if not edges:
        return np.zeros((2, 0), dtype=np.int64)
    return np.array(edges, dtype=np.int64).T


def to_pyg_data(nodes: List[str], features: np.ndarray, edge_index: np.ndarray):
    """Convert numpy arrays into a torch_geometric.data.Data object."""
    if not TORCH_AVAILABLE:
        raise ImportError(
            "torch and torch_geometric are required for to_pyg_data(). "
            "Install them with: pip install torch torch_geometric"
        )
    x = torch.tensor(features, dtype=torch.float)
    ei = torch.tensor(edge_index, dtype=torch.long)
    return Data(x=x, edge_index=ei)
