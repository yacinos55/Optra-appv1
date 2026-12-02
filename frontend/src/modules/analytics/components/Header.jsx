import { Badge } from "./ui/Badge";

const STAGE_TITLES = {
  ingest: ["Ingest", "Load a historian/ERP export, or start from the built-in sample"],
  process: ["Process", "Cleaning, type coercion, and missing-value handling"],
  analyze: ["Analyze", "Descriptive statistics and correlation across numeric columns"],
  model: ["Model", "Train a regression or classification model on the processed data"],
  forecast: ["Forecast", "Holt-Winters time-series projection on a chosen column"],
};

export function Header({ stage, dataset, processed }) {
  const [title, subtitle] = STAGE_TITLES[stage] || ["", ""];
  return (
    <header className="flex items-center justify-between border-b border-base-border bg-base-surface px-7 py-4">
      <div>
        <h1 className="text-[15px] font-semibold text-ink">{title}</h1>
        <p className="mt-0.5 text-[12.5px] text-ink-muted">{subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        {dataset && <Badge tone="brand">dataset loaded</Badge>}
        {processed && <Badge tone="success">processed</Badge>}
        {!dataset && <Badge tone="neutral">no dataset</Badge>}
      </div>
    </header>
  );
}
