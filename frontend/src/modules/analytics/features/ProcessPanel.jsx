import { useState } from "react";
import { PlayCircle, Terminal } from "lucide-react";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Table } from "../components/ui/Table";
import { Badge } from "../components/ui/Badge";
import { EmptyState, InlineError, Spinner } from "../components/ui/Misc";
import { api } from "../lib/api";

const ROLE_TONE = { numeric: "brand", datetime: "amber", categorical: "neutral" };

export function ProcessPanel({ dataset, processed, onProcessed }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const result = await api.summary();
      onProcessed(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  if (!dataset) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={Terminal}
            title="No dataset loaded"
            description="Go to Ingest and load the sample dataset or upload a file first."
          />
        </CardBody>
      </Card>
    );
  }

  const reportRows = processed
    ? Object.entries(processed.column_report).map(([col, r]) => ({
        column: col,
        role: r.role,
        dtype: r.final_dtype,
        missing_before: r.missing_before,
        missing_after: r.missing_after,
        imputation: r.imputation || "—",
      }))
    : [];

  const reportColumns = [
    { key: "column", label: "Column" },
    {
      key: "role",
      label: "Role",
      render: (v) => <Badge tone={ROLE_TONE[v] || "neutral"}>{v}</Badge>,
    },
    { key: "dtype", label: "Type after cleaning" },
    { key: "missing_before", label: "Missing (raw)" },
    { key: "missing_after", label: "Missing (now)" },
    { key: "imputation", label: "Imputation" },
  ];

  const previewColumns = processed
    ? Object.keys(processed.preview[0] || {}).map((c) => ({ key: c, label: c }))
    : [];

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader
          title="Run the cleaning pipeline"
          subtitle="Drops exact duplicates, coerces dates and numeric-looking strings, imputes missing values"
          action={
            <Button variant="primary" onClick={run} disabled={loading}>
              <PlayCircle size={14} />
              {processed ? "Re-run pipeline" : "Run pipeline"}
            </Button>
          }
        />
        <CardBody>
          {loading && <Spinner label="Processing dataset…" />}
          <InlineError message={error} />
          {!loading && !processed && !error && (
            <p className="text-[12.5px] text-ink-muted">
              Not run yet. This inspects every column, infers its role (numeric / datetime /
              categorical), coerces types, and fills missing values with sensible defaults
              (median for numeric columns, forward/backward fill for dates, mode for
              categories).
            </p>
          )}
          {processed && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Rows in" value={processed.n_rows_in} />
              <Stat label="Rows out" value={processed.n_rows_out} />
              <Stat label="Duplicates dropped" value={processed.n_rows_in - processed.n_rows_out} />
              <Stat label="Pipeline steps" value={processed.log.length} />
            </div>
          )}
        </CardBody>
      </Card>

      {processed && (
        <>
          <Card>
            <CardHeader title="Pipeline log" subtitle="Every transformation applied, in order" />
            <CardBody>
              <ol className="flex flex-col gap-1.5">
                {processed.log.map((line, i) => (
                  <li key={i} className="flex gap-2.5 text-[12.5px] text-ink-muted">
                    <span className="font-mono text-ink-faint">{String(i + 1).padStart(2, "0")}</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Column report" subtitle="Inferred role and cleaning outcome per column" />
            <CardBody>
              <Table columns={reportColumns} rows={reportRows} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Processed preview" subtitle="First rows after cleaning" />
            <CardBody>
              <Table columns={previewColumns} rows={processed.preview} />
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-sm border border-base-border bg-base-raised px-3 py-2.5">
      <p className="text-[11px] text-ink-faint">{label}</p>
      <p className="mt-0.5 font-mono text-[16px] text-ink">{value}</p>
    </div>
  );
}
