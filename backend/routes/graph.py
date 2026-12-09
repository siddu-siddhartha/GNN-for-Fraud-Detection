"""
Graph visualization routes: full transaction network and account neighborhood subgraphs.
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

import schemas
from database import get_db
from services.graph_service import get_account_neighborhood, get_full_graph

router = APIRouter(prefix="/api/graph", tags=["Graph"])


@router.get("", response_model=schemas.GraphResponse)
def read_full_graph(
    limit: int = Query(default=500, ge=1, le=2000),
    db: Session = Depends(get_db),
):
    """Return nodes and edges for the Transaction Network Graph page."""
    return get_full_graph(db, limit=limit)


@router.get("/neighborhood/{account_code}", response_model=schemas.GraphResponse)
def read_account_neighborhood(
    account_code: str,
    depth: int = Query(default=2, ge=1, le=4),
    db: Session = Depends(get_db),
):
    """Return the k-hop neighborhood graph around a specific account."""
    return get_account_neighborhood(db, account_code=account_code, depth=depth)
