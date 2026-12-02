import { useCallback, useEffect, useState } from "react";
import { apiUrl } from "@/config";

/**
 * Pings GET /api/health so the sidebar can show whether the backend is reachable.
 *
 * Free Render instances sleep when idle and take roughly a minute to wake, so a
 * failed ping is retried every few seconds ("waking") before giving up ("offline").
 *
 * status: "checking" | "online" | "waking" | "offline"
 */
export function useApiStatus({ intervalMs = 4000, maxAttempts = 25 } = {}) {
  const [status, setStatus] = useState("checking");
  const [run, setRun] = useState(0); // bump to restart the check

  useEffect(() => {
    let cancelled = false;
    let timer;
    let attempts = 0;
    setStatus("checking");

    async function ping() {
      attempts += 1;
      const controller = new AbortController();
      const abortTimer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(apiUrl("/api/health"), { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (!cancelled) setStatus("online");
      } catch {
        if (cancelled) return;
        if (attempts >= maxAttempts) {
          setStatus("offline");
        } else {
          setStatus("waking");
          timer = setTimeout(ping, intervalMs);
        }
      } finally {
        clearTimeout(abortTimer);
      }
    }

    ping();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [intervalMs, maxAttempts, run]);

  const retry = useCallback(() => setRun((n) => n + 1), []);
  return { status, retry };
}
