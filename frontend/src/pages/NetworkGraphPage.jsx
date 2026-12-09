import { useEffect, useState } from "react";
import { api } from "../api/client";
import GraphCanvas from "../components/GraphCanvas";
import { formatCurrency, StatusBadge } from "../components/StatusBadge";

export default function NetworkGraphPage({ onInvestigateTx }) {
  const [graph, setGraph] = useState({ nodes: [], edges: [] });
  const [filterMode, setFilterMode] = useState("all");
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getFullGraph(500)
      .then((data) => {
        setGraph(data);
        if (data.nodes.length && !selectedNode) {
          const highest = [...data.nodes].sort(
            (a, b) => (b.risk_score || 0) - (a.risk_score || 0)
          )[0];
          setSelectedNode(highest);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const visibleEdges = graph.edges.filter((e) => {
    if (filterMode === "fraud") return e.status === "fraud";
    if (filterMode === "risky") return e.status === "fraud" || e.status === "review";
    return true;
  });

  const visibleNodeIds = new Set();
  visibleEdges.forEach((e) => {
    visibleNodeIds.add(e.source);
    visibleNodeIds.add(e.target);
  });

  const visibleNodes =
    filterMode === "all"
      ? graph.nodes
      : graph.nodes.filter((n) => visibleNodeIds.has(n.id));

  const connectedEdges = selectedNode
    ? graph.edges.filter(
        (e) => e.source === selectedNode.id || e.target === selectedNode.id
      )
    : [];

  return (
    <div>
      <div
        className="card"
        style={{
          marginBottom: 18,
          padding: "14px 18px",
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <div className="pill-group">
            {[
              { id: "all", label: "All Connections" },
              { id: "risky", label: "Review + Fraud" },
              { id: "fraud", label: "Fraud Only" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`pill-btn ${filterMode === opt.id ? "active" : ""}`}
                onClick={() => setFilterMode(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 14, fontSize: 12, color: "var(--text-secondary)" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 9, height: 9, borderRadius: 99, background: "#10b981" }} />
              Low Risk
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 9, height: 9, borderRadius: 99, background: "#f59e0b" }} />
              Review
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span style={{ width: 9, height: 9, borderRadius: 99, background: "#ef4444" }} />
              Fraud Hub
            </span>
          </div>
        </div>

        <div className="mono" style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
          {visibleNodes.length} Accounts • {visibleEdges.length} Transfers
        </div>
      </div>

      <div className="split-grid" style={{ gridTemplateColumns: "1.65fr 1fr" }}>
        <div className="card" style={{ padding: 14 }}>
          {loading ? (
            <div style={{ padding: 80, textAlign: "center", color: "var(--text-muted)" }}>
              Building network graph...
            </div>
          ) : (
            <GraphCanvas
              nodes={visibleNodes}
              edges={visibleEdges}
              height={540}
              selectedNodeId={selectedNode?.id}
              onSelectNode={(node) => setSelectedNode(node)}
              onSelectEdge={(edge) => onInvestigateTx(edge.tx_code)}
            />
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Account Inspector</h3>
              <p className="card-subtitle">
                Click any node to inspect risk score & transfers
              </p>
            </div>
          </div>

          {selectedNode ? (
            <div>
              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: 10,
                  padding: 14,
                  marginBottom: 14,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    Account Node
                  </div>
                  <div className="mono" style={{ fontSize: 17, fontWeight: 700 }}>
                    {selectedNode.label}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    Node Risk Score
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 18,
                      fontWeight: 700,
                      color:
                        selectedNode.risk_score >= 0.75
                          ? "#f87171"
                          : selectedNode.risk_score >= 0.5
                          ? "#fbbf24"
                          : "#34d399",
                    }}
                  >
                    {Math.round((selectedNode.risk_score || 0) * 100)}%
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                Connected Transactions ({connectedEdges.length})
              </div>

              <div style={{ display: "grid", gap: 8, maxHeight: 380, overflowY: "auto" }}>
                {connectedEdges.map((edge) => (
                  <div
                    key={edge.tx_code}
                    onClick={() => onInvestigateTx(edge.tx_code)}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-subtle)",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <div>
                      <div className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>
                        {edge.tx_code}
                      </div>
                      <div className="mono" style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                        {edge.source} → {edge.target}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="mono" style={{ fontSize: 12.5, marginBottom: 4 }}>
                        {formatCurrency(edge.amount)}
                      </div>
                      <StatusBadge status={edge.status} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ color: "var(--text-muted)", padding: 24, textAlign: "center" }}>
              Select a node on the canvas.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
