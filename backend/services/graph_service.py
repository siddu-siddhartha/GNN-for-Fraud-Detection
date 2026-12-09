"""
Builds graph representations (nodes + edges) for the frontend's graph
visualization pages, using NetworkX under the hood.
"""
from typing import List, Optional

from sqlalchemy.orm import Session

import models
import schemas


def get_full_graph(db: Session, limit: int = 500) -> schemas.GraphResponse:
    """Return the full account/transaction graph, capped at `limit` edges."""
    transactions = (
        db.query(models.Transaction)
        .order_by(models.Transaction.timestamp.desc())
        .limit(limit)
        .all()
    )
    return _to_graph_response(transactions)


def get_account_neighborhood(
    db: Session, account_code: str, depth: int = 2
) -> schemas.GraphResponse:
    """
    Return the subgraph around a given account, expanding `depth` hops via
    BFS over sender/receiver relationships. Used by the Transaction
    Investigation page's "Related Account Graph" panel.
    """
    import networkx as nx

    all_txs = db.query(models.Transaction).all()
    graph = nx.Graph()
    tx_by_edge = {}
    for tx in all_txs:
        s, r = tx.sender.account_code, tx.receiver.account_code
        graph.add_edge(s, r)
        tx_by_edge.setdefault((s, r), []).append(tx)
        tx_by_edge.setdefault((r, s), []).append(tx)

    if account_code not in graph:
        return schemas.GraphResponse(nodes=[], edges=[])

    visited = {account_code}
    frontier = {account_code}
    for _ in range(depth):
        next_frontier = set()
        for node in frontier:
            next_frontier |= set(graph.neighbors(node))
        next_frontier -= visited
        visited |= next_frontier
        frontier = next_frontier

    sub_txs: List[models.Transaction] = []
    seen_tx_ids = set()
    for u, v in graph.edges():
        if u in visited and v in visited:
            for tx in tx_by_edge.get((u, v), []):
                if tx.id not in seen_tx_ids:
                    sub_txs.append(tx)
                    seen_tx_ids.add(tx.id)

    return _to_graph_response(sub_txs)


def _to_graph_response(transactions) -> schemas.GraphResponse:
    node_map = {}
    edges = []

    for tx in transactions:
        s, r = tx.sender, tx.receiver
        for acc in (s, r):
            if acc.account_code not in node_map:
                node_map[acc.account_code] = schemas.GraphNode(
                    id=acc.account_code,
                    label=acc.account_code,
                    risk_score=acc.risk_score or 0.0,
                    group="account",
                )
        edges.append(
            schemas.GraphEdge(
                source=s.account_code,
                target=r.account_code,
                tx_code=tx.tx_code,
                amount=tx.amount,
                fraud_probability=tx.fraud_probability or 0.0,
                status=tx.status,
            )
        )

    return schemas.GraphResponse(nodes=list(node_map.values()), edges=edges)
