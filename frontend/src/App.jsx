import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Plus } from "lucide-react";
import { api } from "./api/client";
import Sidebar from "./components/Sidebar";
import NewTransactionModal from "./components/NewTransactionModal";
import DashboardPage from "./pages/DashboardPage";
import TransactionsPage from "./pages/TransactionsPage";
import NetworkGraphPage from "./pages/NetworkGraphPage";
import AlertsPage from "./pages/AlertsPage";
import ModelPerformancePage from "./pages/ModelPerformancePage";

const PAGE_TITLES = {
  dashboard: "Fraud Detection Overview",
  transactions: "Transactions & Investigation",
  graph: "Transaction Network Graph",
  alerts: "Alerts Center",
  model: "Model Performance (GCN vs GAT)",
};

export default function App() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [health, setHealth] = useState(null);
  const [summary, setSummary] = useState(null);
  const [trends, setTrends] = useState([]);
  const [distribution, setDistribution] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [modelMetrics, setModelMetrics] = useState([]);
  const [selectedTxCode, setSelectedTxCode] = useState(null);
  const [showNewTxModal, setShowNewTxModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3400);
  };

  const loadAllData = useCallback(async () => {
    try {
      setError("");
      const [
        healthRes,
        summaryRes,
        trendsRes,
        distRes,
        txRes,
        accRes,
        alertRes,
        perfRes,
      ] = await Promise.all([
        api.getHealth(),
        api.getDashboardSummary(),
        api.getFraudTrends(),
        api.getRiskDistribution(),
        api.getTransactions({ limit: 200 }),
        api.getAccounts(),
        api.getAlerts(),
        api.getModelPerformance(),
      ]);

      setHealth(healthRes);
      setSummary(summaryRes);
      setTrends(trendsRes);
      setDistribution(distRes);
      setTransactions(txRes);
      setAccounts(accRes);
      setAlerts(alertRes);
      setModelMetrics(perfRes);
      setSelectedTxCode((prev) => prev || txRes[0]?.tx_code || null);
    } catch (err) {
      setError(err.message || "Unable to connect to FraudGuard backend API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleCreateTransaction = async (payload) => {
    const created = await api.createTransaction(payload);
    await loadAllData();
    setSelectedTxCode(created.tx_code);
    setActiveTab("transactions");
    showToast(
      `${created.tx_code} scored at ${Math.round(
        created.fraud_probability * 100
      )}% (${created.status.toUpperCase()})`
    );
  };

  const handleSimulate = async () => {
    setBusy(true);
    try {
      const created = await api.simulateTransactions(5, 0.4);
      await loadAllData();
      if (created.length) setSelectedTxCode(created[0].tx_code);
      showToast(`Simulated and scored ${created.length} live transactions.`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRescore = async () => {
    setBusy(true);
    try {
      const res = await api.rescoreTransactions();
      await loadAllData();
      showToast(`Re-scored ${res.length} transactions across the graph.`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAlert = async (alertId) => {
    try {
      await api.toggleResolveAlert(alertId);
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleSwitchModel = async (modelType) => {
    setBusy(true);
    try {
      const res = await api.switchModel(modelType);
      await loadAllData();
      showToast(
        `Switched active model to ${res.active_model.toUpperCase()} (${res.rescored_transactions} TXs re-scored).`
      );
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleInvestigateTx = (txCode) => {
    setSelectedTxCode(txCode);
    setActiveTab("transactions");
  };

  const openAlertsCount = alerts.filter((a) => a.resolved === 0).length;

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        openAlertsCount={openAlertsCount}
        health={health}
      />

      <div className="main-area">
        <header className="topbar">
          <div>
            <div className="topbar-title">{PAGE_TITLES[activeTab]}</div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={loadAllData}
            >
              <RefreshCw size={14} /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowNewTxModal(true)}
            >
              <Plus size={14} /> New Transaction
            </button>
          </div>
        </header>

        <main className="page-content">
          {error && (
            <div
              className="card"
              style={{
                borderColor: "rgba(239, 68, 68, 0.5)",
                marginBottom: 18,
                color: "#fca5a5",
              }}
            >
              <strong>API Connection Error:</strong> {error}. Make sure the FastAPI
              server is running on port 8000.
            </div>
          )}

          {loading ? (
            <div className="card" style={{ padding: 48, textAlign: "center", color: "var(--text-secondary)" }}>
              Loading FraudGuard GNN telemetry...
            </div>
          ) : (
            <>
              {activeTab === "dashboard" && (
                <DashboardPage
                  summary={summary}
                  trends={trends}
                  distribution={distribution}
                  alerts={alerts}
                  health={health}
                  busy={busy}
                  onOpenNewTx={() => setShowNewTxModal(true)}
                  onSimulate={handleSimulate}
                  onRescore={handleRescore}
                  onInvestigateTx={handleInvestigateTx}
                  onNavigate={setActiveTab}
                />
              )}

              {activeTab === "transactions" && (
                <TransactionsPage
                  transactions={transactions}
                  selectedTxCode={selectedTxCode}
                  onSelectTxCode={setSelectedTxCode}
                  onOpenNewTx={() => setShowNewTxModal(true)}
                  onSimulate={handleSimulate}
                  busy={busy}
                />
              )}

              {activeTab === "graph" && (
                <NetworkGraphPage onInvestigateTx={handleInvestigateTx} />
              )}

              {activeTab === "alerts" && (
                <AlertsPage
                  alerts={alerts}
                  onToggleResolve={handleToggleAlert}
                  onInvestigateTx={handleInvestigateTx}
                />
              )}

              {activeTab === "model" && (
                <ModelPerformancePage
                  metrics={modelMetrics}
                  health={health}
                  busy={busy}
                  onSwitchModel={handleSwitchModel}
                />
              )}
            </>
          )}
        </main>
      </div>

      <NewTransactionModal
        isOpen={showNewTxModal}
        onClose={() => setShowNewTxModal(false)}
        onSubmit={handleCreateTransaction}
        accounts={accounts}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
