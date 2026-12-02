import { cn } from "../../lib/utils";

export function Input({ className, ...props }) {
  return (
    <input
      className={cn(
        "focus-ring h-9 w-full rounded-md border border-base-600 bg-base-850 px-3 text-[13px] text-base-100",
        "placeholder:text-base-500",
        "tabular-nums",
        className
      )}
      {...props}
    />
  );
}

export function Label({ className, children, ...props }) {
  return (
    <label className={cn("mb-1.5 block text-[12px] font-medium text-base-400", className)} {...props}>
      {children}
    </label>
  );
}

export function Field({ label, suffix, className, children }) {
  return (
    <div className={className}>
      {label && <Label>{label}</Label>}
      <div className="relative">
        {children}
        {suffix && (
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-base-500">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

export function NumberField({ value, onChange, suffix, label, min, step = "any", className }) {
  return (
    <Field label={label} suffix={suffix} className={className}>
      <Input
        type="number"
        min={min}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
        className={suffix ? "pr-10" : ""}
      />
    </Field>
  );
}
