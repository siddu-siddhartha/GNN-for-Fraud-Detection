import { useEffect, useState } from "react";
import { Play, Plus, Search, ShieldAlert, Network } from "lucide-react";
import { api } from "../api/client";
import GraphCanvas from "../components/GraphCanvas";
import {
  formatCurrency,
  ProbabilityBar,
  StatusBadge,
} from "../components/StatusBadge";

export default function TransactionsPage({
  transactions,
  selectedTxCode,
  onSelectTxCode,
  onOpenNewTx,
  onSimulate,
  busy,
}) {
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [neighborhood, setNeighborhood] = useState({ nodes: [], edges: [] });
  const [loadingGraph, setLoadingGraph] = useState(false);

  const filtered = transactions.filter((tx) => {
    if (statusFilter && tx.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${tx.tx_code} ${tx.sender_code} ${tx.receiver_code} ${
        tx.location || ""
      } ${tx.device_id || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const selectedTx =
    transactions.find((t) => t.tx_code === selectedTxCode) || filtered[0] || null;

  useEffect(() => {
    if (!selectedTx) {
      setNeighborhood({ nodes: [], edges: [] });
      return;
    }
    let cancelled = false;
    setLoadingGraph(true);
    api
      .getAccountNeighborhood(selectedTx.sender_code, 2)
      .then((data) => {
        if (!cancelled) setNeighborhood(data);
      })
      .catch(() => {
        if (!cancelled) setNeighborhood({ nodes: [], edges: [] });
      })
      .finally(() => {
        if (!cancelled) setLoadingGraph(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTx?.tx_code, selectedTx?.sender_code]);

  return (
    <div>
      {/* Toolbar */}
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
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ position: "relative" }}>
            <Search
              size={15}
              style={{
                position: "absolute",
                left: 11,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--text-muted)",
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34, width: 250 }}
              placeholder="Search TX, account, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="pill-group">
            {[
              { id: "", label: "All" },
              { id: "normal", label: "Normal" },
              { id: "review", label: "Review" },
              { id: "fraud", label: "Fraud" },
            ].map((opt) => (
              <button
                key={opt.id || "all"}
                type="button"
                className={`pill-btn ${statusFilter === opt.id ? "active" : ""}`}
                onClick={() => setStatusFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={onSimulate}
          >
            <Play size={14} /> Simulate 5
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenNewTx}
          >
            <Plus size={15} /> Score Transaction
          </button>
        </div>
      </div>

      {/* Split Table + Investigation Panel */}
      <div className="split-grid">
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <div
            style={{
              padding: "16px 20px",
              borderBottom: "1px solid var(--border-subtle)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <h3 className="card-title">Transactions ({filtered.length})</h3>
              <p className="card-subtitle">
                Select any row to inspect explanation & 2-hop graph context
              </p>
            </div>
          </div>

          <div className="table-wrap" style={{ maxHeight: 680 }}>
            <table>
              <thead>
                <tr>
                  <th>TX Code</th>
                  <th>Sender → Receiver</th>
                  <th>Amount</th>
                  <th>Risk Score</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => {
                  const isSelected = selectedTx?.tx_code === tx.tx_code;
                  return (
                    <tr
                      key={tx.tx_code}
                      className={isSelected ? "selected" : ""}
                      onClick={() => onSelectTxCode(tx.tx_code)}
                    >
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {tx.tx_code}
                      </td>
                      <td>
                        <div className="mono" style={{ fontSize: 12.5 }}>
                          {tx.sender_code} → {tx.receiver_code}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                          {tx.location || "Unknown location"}
                        </div>
                      </td>
                      <td className="mono">{formatCurrency(tx.amount, tx.currency)}</td>
                      <td style={{ minWidth: 115 }}>
                        <ProbabilityBar probability={tx.fraud_probability} />
                      </td>
                      <td>
                        <StatusBadge status={tx.status} />
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        textAlign: "center",
                        padding: 28,
                        color: "var(--text-muted)",
                      }}
                    >
                      No matching transactions found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Investigation Panel */}
        <div style={{ display: "grid", gap: 16 }}>
          {selectedTx ? (
            <>
              <div className="card">
                <div className="card-header">
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <h3 className="card-title mono" style={{ fontSize: 17 }}>
                        {selectedTx.tx_code}
                      </h3>
                      <StatusBadge status={selectedTx.status} />
                    </div>
                    <p className="card-subtitle">
                      {new Date(selectedTx.timestamp).toLocaleString()}
                    </p>
                  </div>
                  <div
                    className="mono"
                    style={{ fontSize: 18, fontWeight: 700, color: "var(--text-primary)" }}
                  >
                    {formatCurrency(selectedTx.amount, selectedTx.currency)}
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 10,
                    fontSize: 12.5,
                    background: "var(--bg-surface)",
                    padding: 12,
                    borderRadius: 10,
                    border: "1px solid var(--border-subtle)",
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <div style={{ color: "var(--text-muted)" }}>Sender</div>
                    <div className="mono" style={{ fontWeight: 600 }}>
                      {selectedTx.sender_code}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: "var(--text-muted)" }}>Receiver</div>
                    <div className="mono" style={{ fontWeight: 600 }}>
                      {selectedTx.receiver_code}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: "var(--text-muted)" }}>Location</div>
                    <div>{selectedTx.location || "N/A"}</div>
                  </div>
                  <div>
                    <div style={{ color: "var(--text-muted)" }}>Device ID</div>
                    <div className="mono">{selectedTx.device_id || "N/A"}</div>
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                      fontSize: 13,
                      fontWeight: 600,
                      marginBottom: 8,
                    }}
                  >
                    <ShieldAlert size={15} color="#f59e0b" />
                    Why was it flagged?
                  </div>
                  <ul
                    style={{
                      margin: 0,
                      paddingLeft: 18,
                      display: "grid",
                      gap: 6,
                      fontSize: 13,
                      color: "var(--text-secondary)",
                    }}
                  >
                    {(selectedTx.reasons?.length
                      ? selectedTx.reasons
                      : ["No risk explanation recorded."]
                    ).map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="card">
                <div className="card-header" style={{ marginBottom: 10 }}>
                  <div>
                    <h3
                      className="card-title"
                      style={{ display: "flex", alignItems: "center", gap: 7 }}
                    >
                      <Network size={15} color="#38bdf8" />
                      Related Account Graph
                    </h3>
                    <p className="card-subtitle">
                      2-hop neighborhood around{" "}
                      <span className="mono">{selectedTx.sender_code}</span>
                    </p>
                  </div>
                </div>
                {loadingGraph ? (
                  <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>
                    Loading neighborhood subgraph...
                  </div>
                ) : (
                  <GraphCanvas
                    nodes={neighborhood.nodes}
                    edges={neighborhood.edges}
                    height={310}
                    highlightNodeId={selectedTx.sender_code}
                    onSelectEdge={(edge) => onSelectTxCode(edge.tx_code)}
                  />
                )}
              </div>
            </>
          ) : (
            <div className="card" style={{ color: "var(--text-muted)", textAlign: "center" }}>
              Select a transaction to begin investigation.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
