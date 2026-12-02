// Where the backend lives.
//
//  * Local dev:   VITE_API_BASE_URL is unset  -> API_ORIGIN is "" -> calls go to
//                 "/api/..." on the Vite dev server, which proxies them to
//                 http://127.0.0.1:8000 (see vite.config.js).
//  * Production:  set VITE_API_BASE_URL on Vercel to the Render URL, e.g.
//                 https://optra-backend.onrender.com
//
// Vite inlines import.meta.env.VITE_* at BUILD time, so changing the variable
// requires a redeploy.

function normalizeOrigin(value) {
  let v = String(value ?? "").trim();
  if (!v) return "";
  v = v.replace(/\/+$/, "");           // "https://x.onrender.com/"     -> no trailing slash
  v = v.replace(/\/api$/i, "");        // "https://x.onrender.com/api" -> the modules add /api/<module> themselves
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`; // "x.onrender.com" -> would otherwise be treated as a relative path
  return v;
}

export const API_ORIGIN = normalizeOrigin(import.meta.env.VITE_API_BASE_URL);

export const apiUrl = (path) => `${API_ORIGIN}${path}`;
