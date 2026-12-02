import { Loader2 } from "lucide-react";
import { cn } from "../../lib/utils";

export function StatusDot({ state }) {
  const colors = {
    done: "bg-success",
    active: "bg-brand",
    pending: "bg-ink-faint",
    error: "bg-danger",
  };
  return (
    <span
      className={cn(
        "inline-block h-[7px] w-[7px] rounded-full",
        colors[state] || colors.pending,
        state === "active" && "shadow-[0_0_0_3px_rgba(47,169,160,0.18)]"
      )}
    />
  );
}

export function Spinner({ label }) {
  return (
    <div className="flex items-center gap-2 text-[12px] text-ink-muted">
      <Loader2 size={14} className="animate-spin" />
      {label}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
      {Icon && <Icon size={28} className="text-ink-faint" strokeWidth={1.5} />}
      <div>
        <p className="text-[13px] font-medium text-ink">{title}</p>
        {description && <p className="mt-1 max-w-xs text-[12.5px] text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function InlineError({ message }) {
  if (!message) return null;
  return (
    <div className="rounded-sm border border-danger/30 bg-danger-soft px-3 py-2 text-[12.5px] text-danger">
      {message}
    </div>
  );
}

export function Metric({ label, value, tone = "default" }) {
  const toneClass =
    tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-ink";
  return (
    <div className="flex flex-col gap-1 rounded-sm border border-base-border bg-base-raised px-3.5 py-3">
      <span className="text-[11.5px] text-ink-faint">{label}</span>
      <span className={cn("font-mono text-[18px] font-medium", toneClass)}>{value}</span>
    </div>
  );
}
