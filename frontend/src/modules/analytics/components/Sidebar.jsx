import { Activity, Database, FlaskConical, LineChart, Wand2 } from "lucide-react";
import { StatusDot } from "./ui/Misc";
import { cn } from "../lib/utils";

const STAGES = [
  { key: "ingest", label: "Ingest", icon: Database },
  { key: "process", label: "Process", icon: Wand2 },
  { key: "analyze", label: "Analyze", icon: Activity },
  { key: "model", label: "Model", icon: FlaskConical },
  { key: "forecast", label: "Forecast", icon: LineChart },
];

export function Sidebar({ active, onSelect, stageState, datasetMeta }) {
  return (
    <aside className="flex h-full w-[232px] shrink-0 flex-col border-r border-base-border bg-base-surface">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex h-7 w-7 items-center justify-center rounded-sm border border-brand/40 bg-brand-soft">
          <span className="font-mono text-[12px] font-semibold text-brand">O</span>
        </div>
        <div>
          <p className="text-[13px] font-semibold leading-tight text-ink">OPTRA</p>
          <p className="text-[11px] leading-tight text-ink-muted">Analytics module</p>
        </div>
      </div>

      <nav className="flex flex-col gap-0.5 px-3 py-2">
        {STAGES.map((stage, i) => {
          const state = stageState[stage.key] || "pending";
          const isActive = active === stage.key;
          const Icon = stage.icon;
          return (
            <button
              key={stage.key}
              onClick={() => onSelect(stage.key)}
              className={cn(
                "group flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[13px] transition-colors",
                isActive ? "bg-base-raised text-ink" : "text-ink-muted hover:bg-base-raised/60 hover:text-ink"
              )}
            >
              <span className="font-mono text-[11px] text-ink-faint">{String(i + 1).padStart(2, "0")}</span>
              <Icon size={14} className={isActive ? "text-brand" : "text-ink-faint"} />
              <span className="flex-1">{stage.label}</span>
              <StatusDot state={isActive ? "active" : state} />
            </button>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-base-border px-5 py-4">
        <p className="text-[11px] text-ink-faint">Dataset</p>
        <p className="mt-1 truncate text-[12px] text-ink-muted" title={datasetMeta?.source_name}>
          {datasetMeta?.source_name || "None loaded"}
        </p>
        {datasetMeta && (
          <p className="mt-0.5 font-mono text-[11.5px] text-ink-faint">
            {datasetMeta.n_rows.toLocaleString()} rows · {datasetMeta.n_columns} cols
          </p>
        )}
      </div>
    </aside>
  );
}
