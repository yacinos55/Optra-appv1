import { cn } from "../../lib/utils";

const variants = {
  primary:
    "bg-brand text-[#06201D] hover:bg-brand/90 border border-brand disabled:bg-brand/40 disabled:border-brand/40",
  secondary:
    "bg-base-raised text-ink border border-base-border hover:border-ink-faint disabled:text-ink-faint",
  ghost:
    "bg-transparent text-ink-muted border border-transparent hover:text-ink hover:bg-base-raised",
  danger:
    "bg-transparent text-danger border border-danger/40 hover:bg-danger/10",
};

export function Button({
  className,
  variant = "secondary",
  size = "md",
  disabled,
  children,
  ...props
}) {
  const sizes = {
    sm: "text-[12px] px-2.5 py-1.5 gap-1.5",
    md: "text-[13px] px-3.5 py-2 gap-2",
  };
  return (
    <button
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center rounded-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
