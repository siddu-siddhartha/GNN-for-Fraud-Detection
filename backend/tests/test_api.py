"""
Backend API and ML pipeline tests for FraudGuard.
Uses an isolated temporary SQLite database so local dev data is untouched.
"""
import os
import sys
import tempfile

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

# Point SQLite to a temp DB before importing database/main
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import database
import models
from main import app
from services.seed_service import seed_demo_data


@pytest.fixture(scope="module")
def client():
    test_engine = create_engine(
        f"sqlite:///{_tmp_db.name}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    models.Base.metadata.create_all(bind=test_engine)

    db = TestingSessionLocal()
    seed_demo_data(db, force=True)
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[database.get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    test_engine.dispose()
    if os.path.exists(_tmp_db.name):
        os.remove(_tmp_db.name)


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["active_model"] in ("gcn", "gat")


def test_dashboard_analytics_endpoints(client):
    summary = client.get("/api/dashboard/summary")
    assert summary.status_code == 200
    s_data = summary.json()
    assert s_data["total_transactions"] >= 20
    assert s_data["suspicious_transactions"] >= 1
    assert 0.0 <= s_data["accuracy"] <= 1.0

    trends = client.get("/api/dashboard/trends")
    assert trends.status_code == 200
    assert len(trends.json()) >= 1

    dist = client.get("/api/dashboard/risk-distribution")
    assert dist.status_code == 200
    labels = {item["label"] for item in dist.json()}
    assert labels == {"Normal", "Review", "Fraud"}

    perf = client.get("/api/model/performance")
    assert perf.status_code == 200
    model_types = {item["model_type"] for item in perf.json()}
    assert {"gcn", "gat"}.issubset(model_types)


def test_transactions_crud_and_scoring(client):
    list_res = client.get("/api/transactions")
    assert list_res.status_code == 200
    txs = list_res.json()
    assert len(txs) >= 20
    first_code = txs[0]["tx_code"]

    detail_res = client.get(f"/api/transactions/{first_code}")
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["tx_code"] == first_code
    assert isinstance(detail["reasons"], list)
    assert len(detail["reasons"]) >= 1

    create_res = client.post(
        "/api/transactions",
        json={
            "sender_code": "ACC-9001",
            "receiver_code": "ACC-9005",
            "amount": 250000.0,
            "currency": "INR",
            "location": "Unknown / Proxy",
            "device_id": "DEV-EMU-901",
        },
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["fraud_probability"] > 0.5
    assert created["status"] in ("review", "fraud")

    predict_res = client.post("/api/transactions/predict")
    assert predict_res.status_code == 200
    assert len(predict_res.json()) >= 21


def test_graph_and_neighborhood_endpoints(client):
    full_res = client.get("/api/graph")
    assert full_res.status_code == 200
    graph_data = full_res.json()
    assert len(graph_data["nodes"]) >= 10
    assert len(graph_data["edges"]) >= 20

    nb_res = client.get("/api/graph/neighborhood/ACC-9001?depth=2")
    assert nb_res.status_code == 200
    nb_data = nb_res.json()
    node_ids = {n["id"] for n in nb_data["nodes"]}
    assert "ACC-9001" in node_ids
    assert len(nb_data["edges"]) >= 1


def test_alerts_and_model_switch(client):
    alerts_res = client.get("/api/alerts")
    assert alerts_res.status_code == 200
    alerts = alerts_res.json()
    assert len(alerts) >= 1

    alert_id = alerts[0]["id"]
    initial_resolved = alerts[0]["resolved"]
    toggle_res = client.patch(f"/api/alerts/{alert_id}/resolve")
    assert toggle_res.status_code == 200
    assert toggle_res.json()["resolved"] != initial_resolved

    switch_res = client.post("/api/model/switch", json={"model_type": "gat"})
    assert switch_res.status_code == 200
    assert switch_res.json()["active_model"] == "gat"

    # Switch back to gcn
    client.post("/api/model/switch", json={"model_type": "gcn"})
