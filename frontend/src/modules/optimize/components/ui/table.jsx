import { cn } from "../../lib/utils";

export function Table({ className, children }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-base-700/60">
      <table className={cn("w-full border-collapse text-[13px]", className)}>{children}</table>
    </div>
  );
}

export function THead({ children }) {
  return <thead className="bg-base-850/80 text-[11px] uppercase tracking-wide text-base-400">{children}</thead>;
}

export function TBody({ children }) {
  return <tbody className="divide-y divide-base-800">{children}</tbody>;
}

export function TR({ className, children, ...props }) {
  return (
    <tr className={cn("transition-colors hover:bg-base-800/40", className)} {...props}>
      {children}
    </tr>
  );
}

export function TH({ className, children, ...props }) {
  return (
    <th className={cn("px-4 py-2.5 text-left font-medium", className)} {...props}>
      {children}
    </th>
  );
}

export function TD({ className, children, ...props }) {
  return (
    <td className={cn("px-4 py-2.5 tabular-nums text-base-200", className)} {...props}>
      {children}
    </td>
  );
}
