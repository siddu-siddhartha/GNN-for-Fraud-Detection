const API_BASE = import.meta.env.VITE_API_URL || "";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      detail = err.detail || detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  // System
  getHealth: () => request("/api/health"),
  seedDemoData: (force = true) =>
    request(`/api/seed?force=${force}`, { method: "POST" }),

  // Dashboard & Analytics
  getDashboardSummary: () => request("/api/dashboard/summary"),
  getFraudTrends: () => request("/api/dashboard/trends"),
  getRiskDistribution: () => request("/api/dashboard/risk-distribution"),
  getModelPerformance: () => request("/api/model/performance"),
  switchModel: (modelType) =>
    request("/api/model/switch", {
      method: "POST",
      body: JSON.stringify({ model_type: modelType }),
    }),

  // Transactions
  getTransactions: ({ status = "", search = "", limit = 150 } = {}) => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (search) params.set("search", search);
    params.set("limit", String(limit));
    return request(`/api/transactions?${params.toString()}`);
  },
  getTransaction: (txIdentifier) =>
    request(`/api/transactions/${encodeURIComponent(txIdentifier)}`),
  createTransaction: (payload) =>
    request("/api/transactions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  rescoreTransactions: () =>
    request("/api/transactions/predict", { method: "POST" }),
  simulateTransactions: (count = 5, fraudRatio = 0.4) =>
    request("/api/transactions/simulate", {
      method: "POST",
      body: JSON.stringify({ count, fraud_ratio: fraudRatio }),
    }),

  // Accounts & Graph
  getAccounts: () => request("/api/accounts"),
  getFullGraph: (limit = 500) => request(`/api/graph?limit=${limit}`),
  getAccountNeighborhood: (accountCode, depth = 2) =>
    request(`/api/graph/neighborhood/${encodeURIComponent(accountCode)}?depth=${depth}`),

  // Alerts
  getAlerts: ({ resolved = null, severity = "" } = {}) => {
    const params = new URLSearchParams();
    if (resolved !== null && resolved !== undefined) {
      params.set("resolved", String(resolved));
    }
    if (severity) params.set("severity", severity);
    const qs = params.toString();
    return request(`/api/alerts${qs ? `?${qs}` : ""}`);
  },
  toggleResolveAlert: (alertId) =>
    request(`/api/alerts/${alertId}/resolve`, { method: "PATCH" }),
};
