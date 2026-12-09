import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  Cpu,
  IndianRupee,
  Play,
  Plus,
  RefreshCw,
} from "lucide-react";
import KpiCard from "../components/KpiCard";
import { FraudTrendChart, RiskDistributionChart } from "../components/Charts";
import { formatCurrency, ProbabilityBar, StatusBadge } from "../components/StatusBadge";

export default function DashboardPage({
  summary,
  trends,
  distribution,
  alerts,
  health,
  busy,
  onOpenNewTx,
  onSimulate,
  onRescore,
  onInvestigateTx,
  onNavigate,
}) {
  const suspiciousPct = summary?.total_transactions
    ? Math.round((summary.suspicious_transactions / summary.total_transactions) * 100)
    : 0;

  const openAlerts = alerts.filter((a) => a.resolved === 0).slice(0, 5);

  return (
    <div>
      <div className="kpi-grid">
        <KpiCard
          title="Total Transactions"
          value={summary?.total_transactions ?? 0}
          subtitle="Monitored edges in account graph"
          icon={Activity}
          accentColor="#38bdf8"
          accentBg="rgba(56, 189, 248, 0.14)"
        />
        <KpiCard
          title="Flagged & Suspicious"
          value={summary?.suspicious_transactions ?? 0}
          subtitle={`${suspiciousPct}% of total transaction flow`}
          icon={AlertOctagon}
          accentColor="#ef4444"
          accentBg="rgba(239, 68, 68, 0.15)"
        />
        <KpiCard
          title="Model Accuracy"
          value={`${((summary?.accuracy ?? 0.94) * 100).toFixed(1)}%`}
          subtitle={`Active model: ${(health?.active_model || "gcn").toUpperCase()}`}
          icon={Cpu}
          accentColor="#10b981"
          accentBg="rgba(16, 185, 129, 0.14)"
        />
        <KpiCard
          title="Fraud Risk Exposure"
          value={formatCurrency(summary?.fraud_amount ?? 0)}
          subtitle={`Of ${formatCurrency(summary?.total_amount ?? 0)} total volume`}
          icon={IndianRupee}
          accentColor="#f59e0b"
          accentBg="rgba(245, 158, 11, 0.14)"
        />
      </div>

      <div className="charts-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Daily Fraud Detection Trends</h3>
              <p className="card-subtitle">
                Transaction volume segmented by GNN risk classification
              </p>
            </div>
          </div>
          <FraudTrendChart data={trends} />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Risk Distribution</h3>
              <p className="card-subtitle">
                Breakdown across Normal, Review, and Fraud tiers
              </p>
            </div>
          </div>
          <RiskDistributionChart data={distribution} />
        </div>
      </div>

      <div className="split-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Recent Open Alerts</h3>
              <p className="card-subtitle">
                Click any alert to inspect its graph neighborhood & reasons
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onNavigate("alerts")}
            >
              View All
            </button>
          </div>

          {openAlerts.length === 0 ? (
            <div
              style={{
                padding: "24px 12px",
                textAlign: "center",
                color: "var(--text-secondary)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 8,
              }}
            >
              <CheckCircle2 size={24} color="#10b981" />
              <span>All alerts have been resolved.</span>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>TX Code</th>
                    <th>Route</th>
                    <th>Amount</th>
                    <th>Risk</th>
                    <th>Severity</th>
                  </tr>
                </thead>
                <tbody>
                  {openAlerts.map((alert) => (
                    <tr
                      key={alert.id}
                      onClick={() => onInvestigateTx(alert.tx_code)}
                    >
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {alert.tx_code}
                      </td>
                      <td className="mono" style={{ fontSize: 12 }}>
                        {alert.sender_code} → {alert.receiver_code}
                      </td>
                      <td className="mono">{formatCurrency(alert.amount)}</td>
                      <td style={{ minWidth: 115 }}>
                        <ProbabilityBar probability={alert.fraud_probability} />
                      </td>
                      <td>
                        <StatusBadge status={alert.severity} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Live Operations & Simulation</h3>
              <p className="card-subtitle">
                Test the scoring pipeline with live or synthetic transfers
              </p>
            </div>
          </div>

          <div style={{ display: "grid", gap: 12 }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ justifyContent: "space-between", padding: "12px 16px" }}
              onClick={onOpenNewTx}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Plus size={16} /> Score Custom Transaction
              </span>
              <span style={{ fontSize: 11.5, opacity: 0.85 }}>Instant GNN Eval</span>
            </button>

            <button
              type="button"
              className="btn"
              style={{ justifyContent: "space-between", padding: "12px 16px" }}
              disabled={busy}
              onClick={onSimulate}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Play size={16} color="#38bdf8" /> Simulate 5 Live Transactions
              </span>
              <span style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                Normal + Fraud Ring
              </span>
            </button>

            <button
              type="button"
              className="btn"
              style={{ justifyContent: "space-between", padding: "12px 16px" }}
              disabled={busy}
              onClick={onRescore}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <RefreshCw size={16} color="#10b981" /> Re-score Full Graph
              </span>
              <span style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                Recompute Node Risk
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
