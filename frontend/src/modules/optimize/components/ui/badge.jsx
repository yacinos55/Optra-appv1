import { cn } from "../../lib/utils";

const tones = {
  amber: "bg-amber/15 text-amber-soft border-amber/30",
  teal: "bg-teal/15 text-teal-soft border-teal/30",
  rust: "bg-rust/15 text-[#E8926F] border-rust/30",
  neutral: "bg-base-700/40 text-base-300 border-base-600",
};

export function Badge({ tone = "neutral", className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
