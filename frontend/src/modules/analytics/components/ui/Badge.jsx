import { cn } from "../../lib/utils";

const tones = {
  neutral: "bg-base-raised text-ink-muted border-base-border",
  brand: "bg-brand-soft text-brand border-brand/30",
  amber: "bg-amber-tint text-amber border-amber/30",
  success: "bg-success-soft text-success border-success/30",
  danger: "bg-danger-soft text-danger border-danger/30",
};

export function Badge({ className, tone = "neutral", children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-mono",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
