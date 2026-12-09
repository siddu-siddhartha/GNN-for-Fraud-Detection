import { useState } from "react";
import { CheckCircle2, RotateCcw, Search } from "lucide-react";
import {
  formatCurrency,
  ProbabilityBar,
  StatusBadge,
} from "../components/StatusBadge";

export default function AlertsPage({
  alerts,
  onToggleResolve,
  onInvestigateTx,
}) {
  const [resolvedFilter, setResolvedFilter] = useState("open");
  const [severityFilter, setSeverityFilter] = useState("");

  const filtered = alerts.filter((a) => {
    if (resolvedFilter === "open" && a.resolved !== 0) return false;
    if (resolvedFilter === "resolved" && a.resolved !== 1) return false;
    if (severityFilter && a.severity !== severityFilter) return false;
    return true;
  });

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
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <div className="pill-group">
            {[
              { id: "open", label: "Open Alerts" },
              { id: "resolved", label: "Resolved" },
              { id: "all", label: "All" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`pill-btn ${resolvedFilter === opt.id ? "active" : ""}`}
                onClick={() => setResolvedFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="pill-group">
            {[
              { id: "", label: "All Severities" },
              { id: "high", label: "High" },
              { id: "medium", label: "Medium" },
            ].map((opt) => (
              <button
                key={opt.id || "all-sev"}
                type="button"
                className={`pill-btn ${severityFilter === opt.id ? "active" : ""}`}
                onClick={() => setSeverityFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mono" style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
          Showing {filtered.length} of {alerts.length} alerts
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Severity</th>
                <th>TX Code</th>
                <th>Route</th>
                <th>Amount</th>
                <th>Fraud Risk</th>
                <th>Alert Message</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((alert) => (
                <tr key={alert.id} style={{ cursor: "default" }}>
                  <td>
                    <StatusBadge status={alert.severity} />
                  </td>
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {alert.tx_code}
                  </td>
                  <td className="mono" style={{ fontSize: 12.5 }}>
                    {alert.sender_code} → {alert.receiver_code}
                  </td>
                  <td className="mono">{formatCurrency(alert.amount)}</td>
                  <td style={{ minWidth: 120 }}>
                    <ProbabilityBar probability={alert.fraud_probability} />
                  </td>
                  <td style={{ color: "var(--text-secondary)", fontSize: 12.5 }}>
                    {alert.message}
                  </td>
                  <td>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: 8,
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onInvestigateTx(alert.tx_code)}
                      >
                        <Search size={13} /> Investigate
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onToggleResolve(alert.id)}
                      >
                        {alert.resolved === 0 ? (
                          <>
                            <CheckCircle2 size={13} color="#10b981" /> Resolve
                          </>
                        ) : (
                          <>
                            <RotateCcw size={13} /> Reopen
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    style={{
                      textAlign: "center",
                      padding: 32,
                      color: "var(--text-muted)",
                    }}
                  >
                    No alerts match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
