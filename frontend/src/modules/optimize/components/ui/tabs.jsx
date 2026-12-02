import { cn } from "../../lib/utils";

export function Tabs({ tabs, active, onChange, className }) {
  return (
    <div className={cn("inline-flex items-center gap-1 rounded-lg border border-base-700 bg-base-900 p-1", className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "focus-ring flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-[13px] font-medium transition-colors",
            active === t.value
              ? "bg-amber text-base-950"
              : "text-base-400 hover:bg-base-800 hover:text-base-100"
          )}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}
