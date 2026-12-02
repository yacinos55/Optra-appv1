import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/utils";

export function Select({ className, children, ...props }) {
  return (
    <div className="relative inline-block w-full">
      <select
        className={cn(
          "w-full appearance-none rounded-sm border border-base-border bg-base-raised px-3 py-2 text-[13px] text-ink",
          "focus:border-brand focus:outline-none",
          "disabled:text-ink-faint disabled:cursor-not-allowed",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        size={14}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-faint"
      />
    </div>
  );
}

export function MultiSelect({ options, selected, onChange, placeholder }) {
  function toggle(value) {
    if (selected.includes(value)) {
      onChange(selected.filter((v) => v !== value));
    } else {
      onChange([...selected, value]);
    }
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {options.length === 0 && (
        <span className="text-[12px] text-ink-faint">{placeholder || "No columns available"}</span>
      )}
      {options.map((opt) => {
        const active = selected.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            className={cn(
              "rounded-sm border px-2.5 py-1 text-[12px] font-mono transition-colors",
              active
                ? "border-brand bg-brand-soft text-brand"
                : "border-base-border bg-base-raised text-ink-muted hover:border-ink-faint"
            )}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}
