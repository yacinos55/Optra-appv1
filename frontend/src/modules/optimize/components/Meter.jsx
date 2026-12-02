import { cn } from "../lib/utils";

export function Meter({ label, used, capacity, pct, unit, shadowPrice }) {
  const isBinding = pct >= 99.5;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-[13px]">
        <span className="font-medium text-base-200">{label}</span>
        <span className="tabular-nums text-base-400">
          {used.toLocaleString(undefined, { maximumFractionDigits: 0 })} / {capacity.toLocaleString(undefined, { maximumFractionDigits: 0 })} {unit}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-base-800">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            isBinding ? "bg-rust" : "bg-teal"
          )}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-[11px] text-base-500">
        <span>{pct.toFixed(1)}% utilized{isBinding ? " · binding constraint" : ""}</span>
        {shadowPrice > 0.001 && (
          <span className="text-amber-soft">+${shadowPrice.toFixed(2)}/unit marginal value</span>
        )}
      </div>
    </div>
  );
}
