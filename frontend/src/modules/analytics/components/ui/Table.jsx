import { cn } from "../../lib/utils";

export function Table({ columns, rows, className }) {
  return (
    <div className={cn("overflow-x-auto rounded-sm border border-base-border", className)}>
      <table className="w-full border-collapse text-left text-[12.5px]">
        <thead>
          <tr className="bg-base-raised">
            {columns.map((col) => (
              <th
                key={col.key}
                className="whitespace-nowrap border-b border-base-border px-3 py-2 font-medium text-ink-muted"
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-3 py-6 text-center text-ink-faint">
                No rows to display.
              </td>
            </tr>
          )}
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-base-border/60 last:border-0 hover:bg-base-raised/60">
              {columns.map((col) => (
                <td key={col.key} className="whitespace-nowrap px-3 py-1.5 font-mono text-ink">
                  {col.render ? col.render(row[col.key], row) : row[col.key]?.toString() ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
