import { CheckCircle2, Cpu, Layers } from "lucide-react";

const MODEL_DESCRIPTIONS = {
  gcn: {
    name: "GCNFraudDetector (2-Layer Graph Convolutional Network)",
    details:
      "Aggregates normalized 1-hop and 2-hop neighbor features via symmetric GCNConv layers, combining sender and receiver embeddings for edge risk scoring.",
  },
  gat: {
    name: "GATFraudDetector (2-Layer Graph Attention Network)",
    details:
      "Uses 4-head GATConv attention mechanisms so the model learns which neighboring accounts contribute most to fraud propagation and flag explanations.",
  },
};

const NODE_FEATURES = [
  "in_degree — incoming transfer count",
  "out_degree — outgoing transfer count",
  "total_sent — cumulative outgoing volume",
  "total_received — cumulative incoming volume",
  "avg_sent — mean outgoing transaction size",
  "avg_received — mean incoming transaction size",
  "num_unique_counterparties — distinct connected accounts",
];

export default function ModelPerformancePage({
  metrics = [],
  health,
  busy,
  onSwitchModel,
}) {
  const activeModel = health?.active_model || "gcn";

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div
        className="split-grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))" }}
      >
        {metrics.map((m) => {
          const isActive = m.model_type === activeModel;
          const info = MODEL_DESCRIPTIONS[m.model_type] || {
            name: m.model_type.toUpperCase(),
            details: "",
          };
          const statRows = [
            { label: "Accuracy", value: m.accuracy, color: "#38bdf8" },
            { label: "Precision", value: m.precision, color: "#818cf8" },
            { label: "Recall", value: m.recall, color: "#10b981" },
            { label: "F1 Score", value: m.f1_score, color: "#f59e0b" },
          ];

          return (
            <div
              key={m.model_type}
              className="card"
              style={{
                borderColor: isActive
                  ? "rgba(56, 189, 248, 0.55)"
                  : "var(--border-subtle)",
              }}
            >
              <div className="card-header">
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Cpu size={17} color={isActive ? "#38bdf8" : "#94a3b8"} />
                    <h3 className="card-title">{info.name}</h3>
                  </div>
                  <p className="card-subtitle" style={{ marginTop: 4 }}>
                    {info.details}
                  </p>
                </div>
              </div>

              <div style={{ display: "grid", gap: 12, margin: "16px 0 18px" }}>
                {statRows.map((row) => {
                  const pct = Math.round((row.value || 0) * 1000) / 10;
                  return (
                    <div key={row.label}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: 12.5,
                          marginBottom: 5,
                        }}
                      >
                        <span style={{ color: "var(--text-secondary)" }}>
                          {row.label}
                        </span>
                        <span className="mono" style={{ fontWeight: 600 }}>
                          {pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="prob-bar-track" style={{ height: 8 }}>
                        <div
                          className="prob-bar-fill"
                          style={{
                            width: `${pct}%`,
                            background: row.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: 12,
                  borderTop: "1px solid var(--border-subtle)",
                }}
              >
                <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  Evaluated {new Date(m.trained_at).toLocaleString()}
                </span>

                {isActive ? (
                  <span
                    className="badge badge-normal"
                    style={{ padding: "5px 11px" }}
                  >
                    <CheckCircle2 size={13} /> Active Model
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busy}
                    onClick={() => onSwitchModel(m.model_type)}
                  >
                    Activate {m.model_type.toUpperCase()} & Re-Score
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3
              className="card-title"
              style={{ display: "flex", alignItems: "center", gap: 8 }}
            >
              <Layers size={16} color="#38bdf8" />
              Graph Feature Pipeline & Inference Mode
            </h3>
            <p className="card-subtitle">
              Shared 7-dimensional node feature extractor used by both GCN/GAT
              checkpoints and the explainable fallback scorer
            </p>
          </div>
          <span
            className={`badge ${
              health?.using_gnn_checkpoint ? "badge-normal" : "badge-low"
            }`}
          >
            {health?.using_gnn_checkpoint
              ? "PyG Checkpoint Loaded"
              : "Heuristic Fallback Active"}
          </span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 10,
          }}
        >
          {NODE_FEATURES.map((feat, idx) => {
            const [name, desc] = feat.split(" — ");
            return (
              <div
                key={name}
                style={{
                  padding: "10px 12px",
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: 10,
                }}
              >
                <div className="mono" style={{ fontSize: 12.5, color: "#38bdf8" }}>
                  f[{idx}] {name}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                  {desc}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
