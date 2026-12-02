import { API_ORIGIN } from "@/config";

// Thin fetch wrapper for the OPTRA Analytics backend.
// Merged-app version: calls go to the unified backend's /api/analytics mount.
// API_ORIGIN is "" in local dev (Vite proxies /api to the backend) and the
// deployed backend's URL in production (VITE_API_BASE_URL) -- see src/config.js.

const BASE = `${API_ORIGIN}/api/analytics`;

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: options.body instanceof FormData ? undefined : { "Content-Type": "application/json" },
    ...options,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  health: () => request("/health"),
  loadSample: () => request("/sample"),
  upload: (file) => {
    const form = new FormData();
    form.append("file", file);
    return request("/upload", { method: "POST", body: form });
  },
  preview: (rows = 15) => request(`/dataset/preview?rows=${rows}`),
  columns: () => request("/dataset/columns"),
  summary: () => request("/dataset/summary"),
  processedData: (rows = 2000) => request(`/dataset/processed?rows=${rows}`),
  stats: (columns) => request("/analysis/stats", { method: "POST", body: JSON.stringify({ columns }) }),
  trainModel: (payload) => request("/ml/train", { method: "POST", body: JSON.stringify(payload) }),
  forecast: (payload) => request("/forecast", { method: "POST", body: JSON.stringify(payload) }),
};
