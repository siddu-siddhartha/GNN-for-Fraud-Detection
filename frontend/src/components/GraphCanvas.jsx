import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { formatCurrency } from "./StatusBadge";

function computeInitialPositions(nodes, edges, width, height) {
  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.34;
  const pos = {};
  const n = nodes.length || 1;

  nodes.forEach((node, idx) => {
    const angle = (2 * Math.PI * idx) / n - Math.PI / 2;
    pos[node.id] = {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
      vx: 0,
      vy: 0,
    };
  });

  // Deterministic force-directed relaxation so connected clusters group cleanly
  const iterations = 140;
  const k = Math.sqrt((width * height) / Math.max(n, 1)) * 0.55;

  for (let iter = 0; iter < iterations; iter++) {
    const temp = 0.25 * (1 - iter / iterations);
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = pos[nodes[i].id];
        const b = pos[nodes[j].id];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        const force = (k * k) / dist;
        dx = (dx / dist) * force * 0.08;
        dy = (dy / dist) * force * 0.08;
        a.vx += dx;
        a.vy += dy;
        b.vx -= dx;
        b.vy -= dy;
      }
    }

    for (const edge of edges) {
      const a = pos[edge.source];
      const b = pos[edge.target];
      if (!a || !b) continue;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.01;
      const force = (dist - k * 0.9) * 0.04;
      dx = (dx / dist) * force;
      dy = (dy / dist) * force;
      a.vx += dx;
      a.vy += dy;
      b.vx -= dx;
      b.vy -= dy;
    }

    for (const node of nodes) {
      const p = pos[node.id];
      // Gentle center gravity
      p.vx += (cx - p.x) * 0.015;
      p.vy += (cy - p.y) * 0.015;

      p.x += p.vx * temp;
      p.y += p.vy * temp;
      p.vx *= 0.6;
      p.vy *= 0.6;

      p.x = Math.max(46, Math.min(width - 46, p.x));
      p.y = Math.max(40, Math.min(height - 40, p.y));
    }
  }

  return pos;
}

export default function GraphCanvas({
  nodes = [],
  edges = [],
  height = 460,
  highlightNodeId = null,
  selectedNodeId = null,
  onSelectNode,
  onSelectEdge,
}) {
  const width = 760;
  const svgRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [positions, setPositions] = useState({});
  const [draggingId, setDraggingId] = useState(null);
  const [hoveredEdge, setHoveredEdge] = useState(null);
  const [hoveredNode, setHoveredNode] = useState(null);

  const layoutSeed = useMemo(
    () =>
      `${nodes.map((n) => n.id).join(",")}::${edges
        .map((e) => e.tx_code)
        .join(",")}`,
    [nodes, edges]
  );

  useEffect(() => {
    if (nodes.length) {
      setPositions(computeInitialPositions(nodes, edges, width, height));
    } else {
      setPositions({});
    }
  }, [layoutSeed, height]);

  const handlePointerMove = (e) => {
    if (!draggingId || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;
    const rawX = (e.clientX - rect.left) * scaleX;
    const rawY = (e.clientY - rect.top) * scaleY;

    // Account for zoom centered at (width/2, height/2)
    const x = (rawX - width / 2) / zoom + width / 2;
    const y = (rawY - height / 2) / zoom + height / 2;

    setPositions((prev) => ({
      ...prev,
      [draggingId]: { ...prev[draggingId], x, y },
    }));
  };

  const stopDrag = () => setDraggingId(null);

  const nodeColor = (risk) => {
    if (risk >= 0.75) return "#ef4444";
    if (risk >= 0.5) return "#f59e0b";
    return "#10b981";
  };

  const edgeColor = (status) => {
    if (status === "fraud") return "#ef4444";
    if (status === "review") return "#f59e0b";
    return "#334155";
  };

  if (!nodes.length) {
    return (
      <div
        style={{
          height,
          display: "grid",
          placeItems: "center",
          color: "var(--text-muted)",
          border: "1px dashed var(--border-subtle)",
          borderRadius: 12,
        }}
      >
        No graph connections found for this selection.
      </div>
    );
  }

  return (
    <div
      style={{
        position: "relative",
        background: "#090e1a",
        border: "1px solid var(--border-subtle)",
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      {/* Controls */}
      <div
        style={{
          position: "absolute",
          top: 10,
          right: 10,
          zIndex: 5,
          display: "flex",
          gap: 6,
        }}
      >
        <button
          type="button"
          className="btn btn-sm"
          title="Zoom In"
          onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.2).toFixed(2)))}
        >
          <ZoomIn size={14} />
        </button>
        <button
          type="button"
          className="btn btn-sm"
          title="Zoom Out"
          onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.2).toFixed(2)))}
        >
          <ZoomOut size={14} />
        </button>
        <button
          type="button"
          className="btn btn-sm"
          title="Reset Layout"
          onClick={() => {
            setZoom(1);
            setPositions(computeInitialPositions(nodes, edges, width, height));
          }}
        >
          <RotateCcw size={14} />
        </button>
      </div>

      {/* Hover Tooltip */}
      {(hoveredEdge || hoveredNode) && (
        <div
          style={{
            position: "absolute",
            top: 10,
            left: 10,
            zIndex: 5,
            background: "rgba(15, 22, 36, 0.94)",
            border: "1px solid var(--border-strong)",
            borderRadius: 8,
            padding: "7px 11px",
            fontSize: 12,
            pointerEvents: "none",
          }}
        >
          {hoveredNode ? (
            <div>
              <strong className="mono">{hoveredNode.label}</strong> • Risk{" "}
              <span className="mono" style={{ color: nodeColor(hoveredNode.risk_score) }}>
                {Math.round(hoveredNode.risk_score * 100)}%
              </span>
            </div>
          ) : (
            <div>
              <strong className="mono">{hoveredEdge.tx_code}</strong>:{" "}
              {hoveredEdge.source} → {hoveredEdge.target} •{" "}
              <span className="mono">{formatCurrency(hoveredEdge.amount)}</span> (
              {Math.round(hoveredEdge.fraud_probability * 100)}% risk)
            </div>
          )}
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        style={{
          width: "100%",
          height,
          display: "block",
          cursor: draggingId ? "grabbing" : "default",
          userSelect: "none",
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDrag}
        onPointerLeave={stopDrag}
      >
        <defs>
          <marker
            id="arrow-normal"
            viewBox="0 0 10 10"
            refX="18"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
          </marker>
          <marker
            id="arrow-review"
            viewBox="0 0 10 10"
            refX="18"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#f59e0b" />
          </marker>
          <marker
            id="arrow-fraud"
            viewBox="0 0 10 10"
            refX="18"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444" />
          </marker>
        </defs>

        <g
          transform={`translate(${width / 2}, ${height / 2}) scale(${zoom}) translate(${-width / 2}, ${-height / 2})`}
        >
          {/* Edges */}
          {edges.map((edge, idx) => {
            const s = positions[edge.source];
            const t = positions[edge.target];
            if (!s || !t) return null;

            const isRisky = edge.status === "fraud" || edge.status === "review";
            const strokeW = edge.status === "fraud" ? 2.4 : edge.status === "review" ? 2 : 1.3;
            const markerId =
              edge.status === "fraud"
                ? "url(#arrow-fraud)"
                : edge.status === "review"
                ? "url(#arrow-review)"
                : "url(#arrow-normal)";

            return (
              <line
                key={`${edge.tx_code}-${idx}`}
                x1={s.x}
                y1={s.y}
                x2={t.x}
                y2={t.y}
                stroke={edgeColor(edge.status)}
                strokeOpacity={isRisky ? 0.9 : 0.65}
                strokeWidth={strokeW}
                markerEnd={markerId}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHoveredEdge(edge)}
                onMouseLeave={() => setHoveredEdge(null)}
                onClick={() => onSelectEdge && onSelectEdge(edge)}
              />
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const p = positions[node.id];
            if (!p) return null;
            const color = nodeColor(node.risk_score);
            const isHighlighted =
              node.id === highlightNodeId || node.id === selectedNodeId;
            const radius = 12 + Math.round((node.risk_score || 0) * 6);

            return (
              <g
                key={node.id}
                transform={`translate(${p.x}, ${p.y})`}
                style={{ cursor: "grab" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setDraggingId(node.id);
                }}
                onMouseEnter={() => setHoveredNode(node)}
                onMouseLeave={() => setHoveredNode(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onSelectNode) onSelectNode(node);
                }}
              >
                {isHighlighted && (
                  <circle
                    r={radius + 6}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={2}
                    strokeDasharray="3 2"
                  />
                )}
                <circle
                  r={radius}
                  fill="#0f172a"
                  stroke={color}
                  strokeWidth={2.6}
                />
                <circle r={Math.max(4, radius * 0.4)} fill={color} />
                <text
                  y={radius + 14}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight={isHighlighted ? "700" : "500"}
                  fill={isHighlighted ? "#38bdf8" : "#cbd5e1"}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
