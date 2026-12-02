import { API_ORIGIN } from "@/config";

/**
 * Thin API client for the OPTRA refining-optimization backend.
 *
 * Merged-app version: calls go to the unified backend's /api/optimize mount.
 * API_ORIGIN is "" in local dev (Vite proxies /api to the backend) and the
 * deployed backend's URL in production (VITE_API_BASE_URL) -- see src/config.js.
 */
const BASE = `${API_ORIGIN}/api/optimize`;

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail || detail;
    } catch {
      // ignore - non-JSON error body
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  getSampleModel: () => request("/models/sample"),
  listModels: () => request("/models"),
  createModel: (payload) =>
    request("/models", { method: "POST", body: JSON.stringify(payload) }),
  updateModel: (modelId, payload) =>
    request(`/models/${modelId}`, { method: "PUT", body: JSON.stringify(payload) }),
  getModel: (modelId) => request(`/models/${modelId}`),
  optimize: (modelId) => request(`/models/${modelId}/optimize`, { method: "POST" }),
  compareScenarios: (modelId, scenarios) =>
    request(`/models/${modelId}/scenarios`, {
      method: "POST",
      body: JSON.stringify({ scenarios }),
    }),
};
