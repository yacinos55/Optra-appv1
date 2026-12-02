import { useRef, useState } from "react";
import { FileUp, Gauge } from "lucide-react";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { Table } from "../components/ui/Table";
import { InlineError, Spinner } from "../components/ui/Misc";
import { api } from "../lib/api";

export function IngestPanel({ dataset, onDatasetLoaded }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  async function handleSample() {
    setLoading(true);
    setError(null);
    try {
      const info = await api.loadSample();
      onDatasetLoaded(info);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const info = await api.upload(file);
      onDatasetLoaded(info);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  }

  const columns = dataset
    ? dataset.columns.map((c) => ({ key: c, label: `${c}  ·  ${dataset.dtypes[c]}` }))
    : [];

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader
          title="Bring in production data"
          subtitle="CSV or Excel export from a historian / ERP system, or use the built-in sample"
        />
        <CardBody>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <button
              onClick={handleSample}
              disabled={loading}
              className="flex flex-col items-start gap-2 rounded-md border border-base-border bg-base-raised p-4 text-left transition-colors hover:border-brand/50 disabled:opacity-60"
            >
              <Gauge size={18} className="text-brand" />
              <span className="text-[13px] font-medium text-ink">Load sample dataset</span>
              <span className="text-[12px] text-ink-muted">
                Two years of synthetic daily production data for a distillation unit — feed rate,
                energy use, yield, downtime, and efficiency. Ready immediately, no file needed.
              </span>
            </button>

            <button
              onClick={() => inputRef.current?.click()}
              disabled={loading}
              className="flex flex-col items-start gap-2 rounded-md border border-base-border bg-base-raised p-4 text-left transition-colors hover:border-brand/50 disabled:opacity-60"
            >
              <FileUp size={18} className="text-ink-muted" />
              <span className="text-[13px] font-medium text-ink">Upload a file</span>
              <span className="text-[12px] text-ink-muted">
                .csv, .xlsx, or .xls. Parsed on the backend with pandas; the first row is treated
                as the header.
              </span>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={handleFile}
              />
            </button>
          </div>

          <div className="mt-4">
            {loading && <Spinner label="Reading dataset…" />}
            <InlineError message={error} />
          </div>
        </CardBody>
      </Card>

      {dataset && (
        <Card>
          <CardHeader
            title="Raw preview"
            subtitle={`${dataset.n_rows.toLocaleString()} rows · ${dataset.n_columns} columns · ${dataset.source_name}`}
          />
          <CardBody>
            <Table columns={columns} rows={dataset.preview} />
            <p className="mt-3 text-[12px] text-ink-faint">
              Showing the first {dataset.preview.length} rows exactly as parsed, before any
              cleaning. Move to the Process stage to run the cleaning pipeline.
            </p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
