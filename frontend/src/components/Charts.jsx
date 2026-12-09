import { useState } from "react";

export function FraudTrendChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data.length) {
    return (
      <div style={{ color: "var(--text-muted)", padding: 24, textAlign: "center" }}>
        No transaction trend data yet.
      </div>
    );
  }

  const width = 560;
  const height = 220;
  const padL = 34;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxTotal = Math.max(
    1,
    ...data.map((d) => d.normal + d.suspicious + d.fraud)
  );
  const barGroupW = plotW / data.length;
  const barW = Math.min(34, Math.max(12, barGroupW * 0.56));

  return (
    <div style={{ position: "relative" }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
          const y = padT + plotH * (1 - tick);
          const label = Math.round(maxTotal * tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke="rgba(148, 163, 184, 0.12)"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#64748b"
                fontFamily="JetBrains Mono, monospace"
              >
                {label}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const x = padL + idx * barGroupW + (barGroupW - barW) / 2;
          const hNormal = (d.normal / maxTotal) * plotH;
          const hReview = (d.suspicious / maxTotal) * plotH;
          const hFraud = (d.fraud / maxTotal) * plotH;

          const yNormal = padT + plotH - hNormal;
          const yReview = yNormal - hReview;
          const yFraud = yReview - hFraud;

          return (
            <g
              key={d.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: "pointer" }}
            >
              {hoveredIdx === idx && (
                <rect
                  x={x - 5}
                  y={padT}
                  width={barW + 10}
                  height={plotH}
                  rx={6}
                  fill="rgba(56, 189, 248, 0.08)"
                />
              )}
              {hNormal > 0 && (
                <rect
                  x={x}
                  y={yNormal}
                  width={barW}
                  height={hNormal}
                  rx={2}
                  fill="#10b981"
                />
              )}
              {hReview > 0 && (
                <rect
                  x={x}
                  y={yReview}
                  width={barW}
                  height={hReview}
                  rx={2}
                  fill="#f59e0b"
                />
              )}
              {hFraud > 0 && (
                <rect
                  x={x}
                  y={yFraud}
                  width={barW}
                  height={hFraud}
                  rx={2}
                  fill="#ef4444"
                />
              )}
              <text
                x={x + barW / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="10"
                fill="#94a3b8"
                fontFamily="JetBrains Mono, monospace"
              >
                {d.date.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: 8,
          fontSize: 12,
          color: "var(--text-secondary)",
        }}
      >
        <div style={{ display: "flex", gap: 14 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: "#10b981" }} />
            Normal
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: "#f59e0b" }} />
            Review
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 9, height: 9, borderRadius: 2, background: "#ef4444" }} />
            Fraud
          </span>
        </div>

        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="mono" style={{ fontSize: 11.5, color: "var(--text-primary)" }}>
            {data[hoveredIdx].date}: {data[hoveredIdx].normal} normal,{" "}
            {data[hoveredIdx].suspicious} review, {data[hoveredIdx].fraud} fraud
          </div>
        )}
      </div>
    </div>
  );
}

export function RiskDistributionChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const colorMap = {
    Normal: "#10b981",
    Review: "#f59e0b",
    Fraud: "#ef4444",
  };

  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const r = 64;
  const circumference = 2 * Math.PI * r;

  let offset = 0;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-around",
        gap: 16,
        flexWrap: "wrap",
        padding: "8px 0",
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="rgba(148, 163, 184, 0.14)"
          strokeWidth={18}
        />
        {total > 0 &&
          data.map((slice) => {
            const pct = slice.value / total;
            const dash = pct * circumference;
            const currentOffset = offset;
            offset += dash;
            if (slice.value === 0) return null;
            return (
              <circle
                key={slice.label}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={colorMap[slice.label] || "#38bdf8"}
                strokeWidth={18}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-currentOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
              />
            );
          })}
        <text
          x={cx}
          y={cy - 3}
          textAnchor="middle"
          fontSize="22"
          fontWeight="700"
          fill="#f1f5f9"
          fontFamily="JetBrains Mono, monospace"
        >
          {total}
        </text>
        <text
          x={cx}
          y={cy + 15}
          textAnchor="middle"
          fontSize="11"
          fill="#94a3b8"
        >
          Scored TXs
        </text>
      </svg>

      <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 140 }}>
        {data.map((item) => {
          const pct = total ? Math.round((item.value / total) * 100) : 0;
          return (
            <div
              key={item.label}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
                fontSize: 13,
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 99,
                    background: colorMap[item.label] || "#38bdf8",
                  }}
                />
                {item.label}
              </span>
              <span className="mono" style={{ color: "var(--text-secondary)" }}>
                {item.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
