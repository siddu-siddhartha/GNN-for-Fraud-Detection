import {
  Activity,
  AlertTriangle,
  Cpu,
  LayoutDashboard,
  Network,
  ShieldCheck,
  ArrowLeftRight,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard },
  { id: "transactions", label: "Transactions", icon: ArrowLeftRight },
  { id: "graph", label: "Network Graph", icon: Network },
  { id: "alerts", label: "Alerts Center", icon: AlertTriangle },
  { id: "model", label: "Model Metrics", icon: Cpu },
];

export default function Sidebar({
  activeTab,
  onSelectTab,
  openAlertsCount,
  health,
}) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <ShieldCheck size={20} />
        </div>
        <div>
          <div className="brand-title">FraudGuard</div>
          <div className="brand-sub">GNN Risk Intelligence</div>
        </div>
      </div>

      <nav className="nav-list">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? "active" : ""}`}
              onClick={() => onSelectTab(item.id)}
            >
              <span className="nav-item-left">
                <Icon size={17} />
                <span>{item.label}</span>
              </span>
              {item.id === "alerts" && openAlertsCount > 0 && (
                <span className="nav-badge">{openAlertsCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 6,
          }}
        >
          <span style={{ color: "var(--text-secondary)", fontWeight: 500 }}>
            Inference Engine
          </span>
          <Activity size={14} color="#34d399" />
        </div>
        <div className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>
          {(health?.active_model || "gcn").toUpperCase()} •{" "}
          <span style={{ color: health?.using_gnn_checkpoint ? "#34d399" : "#38bdf8" }}>
            {health?.using_gnn_checkpoint ? "PyG Checkpoint" : "Graph Heuristic"}
          </span>
        </div>
        <div style={{ color: "var(--text-muted)", fontSize: 11, marginTop: 4 }}>
          Fraud ≥ {((health?.fraud_threshold ?? 0.75) * 100).toFixed(0)}% • Review ≥{" "}
          {((health?.review_threshold ?? 0.5) * 100).toFixed(0)}%
        </div>
      </div>
    </aside>
  );
}
