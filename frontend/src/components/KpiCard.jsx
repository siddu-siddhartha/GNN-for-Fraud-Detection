export default function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accentColor = "#38bdf8",
  accentBg = "rgba(56, 189, 248, 0.14)",
}) {
  return (
    <div className="kpi-card">
      <div className="kpi-top">
        <span>{title}</span>
        {Icon && (
          <span
            className="kpi-icon"
            style={{ background: accentBg, color: accentColor }}
          >
            <Icon size={18} />
          </span>
        )}
      </div>
      <div className="kpi-value">{value}</div>
      {subtitle && <div className="kpi-sub">{subtitle}</div>}
    </div>
  );
}
