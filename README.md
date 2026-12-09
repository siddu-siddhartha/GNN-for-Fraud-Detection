# FraudGuard — GNN Financial Fraud Detection

Full-stack financial fraud detection & graph investigation platform powered by **FastAPI**, **SQLAlchemy**, **NetworkX**, **PyTorch Geometric (GCN & GAT)**, and **React + Vite**.

## Project Structure

```text
├── backend/
│   ├── main.py                  # FastAPI entrypoint, CORS, lifespan DB init + demo seeding
│   ├── config.py                # Pydantic settings (.env + SQLite fallback)
│   ├── database.py              # MySQL / SQLite engine & session factory
│   ├── models.py                # Account, Transaction, Alert, ModelMetric ORM models
│   ├── schemas.py               # Pydantic request/response contracts
│   ├── requirements.txt
│   ├── ml/
│   │   ├── gcn_model.py         # 2-layer GCNFraudDetector (optional torch_geometric)
│   │   ├── gat_model.py         # 2-layer GATFraudDetector with attention weights
│   │   ├── preprocessing.py     # NetworkX graph + 7-feature node matrix builder
│   │   ├── prediction.py        # FraudPredictor (GNN checkpoint + heuristic fallback)
│   │   └── train.py             # Offline trainer producing checkpoints/{gcn,gat}_fraud.pt
│   ├── routes/
│   │   ├── analytics.py         # /api/dashboard/* & /api/model/*
│   │   ├── transactions.py      # /api/transactions/*
│   │   ├── accounts.py          # /api/accounts/*
│   │   ├── graph.py             # /api/graph & /api/graph/neighborhood/{account_code}
│   │   └── alerts.py            # /api/alerts/*
│   ├── services/
│   │   ├── fraud_service.py     # Risk scoring pipeline & alert generation
│   │   ├── graph_service.py     # Full graph & k-hop BFS neighborhood queries
│   │   ├── analytics_service.py # KPI summary, trends, risk distribution, model metrics
│   │   └── seed_service.py      # Realistic normal + fraud-ring demo data & simulator
│   └── tests/
│       └── test_api.py          # End-to-end API & scoring pipeline tests
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js           # Proxies /api -> http://127.0.0.1:8000
    └── src/
        ├── App.jsx
        ├── index.css
        ├── api/client.js        # Backend API client
        ├── components/          # Sidebar, KpiCard, Charts, GraphCanvas, Modal
        └── pages/               # Overview, Transactions, NetworkGraph, Alerts, ModelMetrics
```

## Quick Start

### 1. Backend (FastAPI)

```powershell
cd backend
python -m uvicorn main:app --reload --port 8000
```

By default (`USE_SQLITE_FALLBACK=true`), if MySQL is not running locally, the backend transparently uses a local `fraudguard.db` SQLite database and auto-seeds realistic sample accounts, transactions, alerts, and GCN/GAT metrics on startup.

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

### 3. Running Backend Tests

```powershell
cd backend
python -m pytest -v
```

### 4. Optional: Training Real GCN / GAT Checkpoints

If you install `torch` and `torch-geometric` in a compatible Python environment:

```powershell
cd backend
python -m ml.train --model all --epochs 100
```

This writes `backend/ml/checkpoints/gcn_fraud.pt` and `gat_fraud.pt`, which `FraudPredictor` loads automatically on startup. Without PyTorch installed, `FraudPredictor` seamlessly uses the explainable graph-heuristic scorer.
