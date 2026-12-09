export function StatusBadge({ status }) {
  const normalized = (status || "normal").toLowerCase();
  return <span className={`badge badge-${normalized}`}>{normalized}</span>;
}

export function ProbabilityBar({ probability }) {
  const pct = Math.round((probability || 0) * 100);
  const color =
    pct >= 75 ? "#ef4444" : pct >= 50 ? "#f59e0b" : "#10b981";
  return (
    <div className="prob-bar-wrap">
      <div className="prob-bar-track">
        <div
          className="prob-bar-fill"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
      <span className="mono" style={{ fontSize: 12, minWidth: 34, textAlign: "right" }}>
        {pct}%
      </span>
    </div>
  );
}

export function formatCurrency(amount, currency = "INR") {
  const val = Number(amount || 0);
  if (currency === "INR") {
    return `₹${val.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
  }
  return `${currency} ${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}
