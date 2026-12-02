import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Local development: the browser talks to this dev server (http://localhost:5173)
// and Vite forwards /api/* to the FastAPI backend on port 8000, so no CORS and
// no VITE_API_BASE_URL are needed locally. In production (Vercel) the app calls
// the Render backend directly using VITE_API_BASE_URL -- see src/config.js.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": { target: "http://127.0.0.1:8000", changeOrigin: true },
    },
  },
});
