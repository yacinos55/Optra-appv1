import { cn } from "../../lib/utils";

const variants = {
  primary:
    "bg-amber text-base-950 hover:bg-amber-soft disabled:bg-base-700 disabled:text-base-400 font-semibold",
  secondary:
    "bg-base-800 text-base-100 border border-base-600 hover:bg-base-700 disabled:opacity-50",
  ghost: "text-base-300 hover:text-base-100 hover:bg-base-800",
  teal: "bg-teal text-base-950 hover:bg-teal-soft font-semibold",
};

const sizes = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  children,
  ...props
}) {
  return (
    <button
      className={cn(
        "focus-ring inline-flex items-center justify-center gap-2 rounded-lg transition-colors disabled:cursor-not-allowed",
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
