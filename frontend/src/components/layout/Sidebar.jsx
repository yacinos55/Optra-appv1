import { NavLink } from "react-router-dom";
import { BarChart3, Gauge, RefreshCw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useApiStatus } from "@/lib/useApiStatus";
import { API_ORIGIN } from "@/config";

const MODULES = [
  {
    to: "/optimize",
    label: "Optimize",
    description: "Crude allocation, costs & scenarios",
    icon: Gauge,
    iconActive: "text-amber",
    barActive: "bg-amber",
  },
  {
    to: "/analytics",
    label: "Analytics",
    description: "Data cleaning, ML & forecasting",
    icon: BarChart3,
    iconActive: "text-brand",
    barActive: "bg-brand",
  },
];

const STATUS = {
  checking: { dot: "bg-base-500", text: "Checking API…" },
  online: { dot: "bg-success", text: "API online" },
  waking: { dot: "bg-amber animate-pulse", text: "Waking API… free servers can take ~1 min" },
  offline: { dot: "bg-danger", text: "API unreachable" },
};

function ApiStatus() {
  const { status, retry } = useApiStatus();
  const s = STATUS[status];
  return (
    <div className="border-t border-border px-4 py-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground" role="status" aria-live="polite">
        <span className={cn("h-2 w-2 shrink-0 rounded-full", s.dot)} />
        <span className="flex-1">{s.text}</span>
        {status === "offline" && (
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={retry} aria-label="Retry connection">
            <RefreshCw />
          </Button>
        )}
      </div>
      <p className="mt-1 truncate font-mono text-[10.5px] text-base-500" title={API_ORIGIN || "same origin (dev proxy)"}>
        {API_ORIGIN || "dev proxy → :8000"}
      </p>
    </div>
  );
}

export default function Sidebar({ open, onClose }) {
  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-border bg-card transition-transform duration-200 md:static md:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full"
      )}
      aria-label="Primary"
    >
      <div className="flex items-center gap-3 px-4 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber/15">
          <span className="h-3.5 w-3.5 rounded-full border-[3px] border-amber" />
        </div>
        <div className="flex-1">
          <p className="font-display text-[17px] font-semibold leading-none tracking-tight text-foreground">OPTRA</p>
          <p className="mt-1 text-[11px] leading-none text-muted-foreground">Refining platform</p>
        </div>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onClose} aria-label="Close menu">
          <X />
        </Button>
      </div>

      <nav className="flex flex-col gap-1 px-3 py-2" aria-label="Modules">
        <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-base-500">Modules</p>
        {MODULES.map(({ to, label, description, icon: Icon, iconActive, barActive }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            className={({ isActive }) =>
              cn(
                "group relative flex items-center gap-3 rounded-md px-3 py-2.5 transition-colors",
                isActive ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    "absolute left-0 top-2 bottom-2 w-0.5 rounded-full transition-opacity",
                    barActive,
                    isActive ? "opacity-100" : "opacity-0"
                  )}
                />
                <Icon size={18} className={cn("shrink-0", isActive ? iconActive : "text-base-500 group-hover:text-base-300")} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-tight">{label}</span>
                  <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-muted-foreground">{description}</span>
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto">
        <ApiStatus />
      </div>
    </aside>
  );
}
