import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3 } from "lucide-react";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { MultiSelect } from "../components/ui/Select";
import { Table } from "../components/ui/Table";
import { EmptyState, InlineError, Spinner } from "../components/ui/Misc";
import { AXIS_PROPS, CHART_COLORS, TOOLTIP_STYLE } from "../components/charts/theme";
import { api } from "../lib/api";
import { formatNumber } from "../lib/utils";

const SERIES_COLORS = [CHART_COLORS.brand, CHART_COLORS.amber, CHART_COLORS.blue, CHART_COLORS.violet];

export function AnalyzePanel({ processed, columnInfo }) {
  const numericCols = columnInfo?.numeric || [];
  const dateCol = columnInfo?.datetime?.[0];

  const [selected, setSelected] = useState([]);
  const [stats, setStats] = useState(null);
  const [series, setSeries] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (numericCols.length && selected.length === 0) {
      setSelected(numericCols.slice(0, Math.min(3, numericCols.length)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numericCols.join(",")]);

  useEffect(() => {
    if (!processed) return;
    api.processedData(2000).then(setSeries).catch(() => {});
  }, [processed]);

  async function runStats() {
    setLoading(true);
    setError(null);
    try {
      const result = await api.stats(selected.length ? selected : null);
      setStats(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const chartData = useMemo(() => {
    if (!series || !dateCol) return [];
    return series.rows.map((r) => {
      const point = { date: r[dateCol] };
      selected.forEach((c) => (point[c] = r[c]));
      return point;
    });
  }, [series, dateCol, selected]);

  if (!processed) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={BarChart3}
            title="Dataset not processed yet"
            description="Run the cleaning pipeline on the Process stage before analyzing."
          />
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader
          title="Select numeric columns"
          subtitle="Used for the chart below and the descriptive statistics / correlation table"
        />
        <CardBody className="flex flex-col gap-4">
          <MultiSelect options={numericCols} selected={selected} onChange={setSelected} />
        </CardBody>
      </Card>

      {dateCol && selected.length > 0 && (
        <Card>
          <CardHeader title="Time series" subtitle={`Selected columns over "${dateCol}"`} />
          <CardBody>
            <div className="h-[280px] w-full">
              <ResponsiveContainer>
                <LineChart data={chartData} margin={{ top: 4, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="2 4" vertical={false} />
                  <XAxis dataKey="date" {...AXIS_PROPS} minTickGap={40} />
                  <YAxis {...AXIS_PROPS} width={56} />
                  <Tooltip {...TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }} />
                  {selected.map((c, i) => (
                    <Line
                      key={c}
                      type="monotone"
                      dataKey={c}
                      stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
                      dot={false}
                      strokeWidth={1.6}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader
          title="Descriptive statistics & correlation"
          subtitle="Computed with pandas .describe() / .corr() on the processed data"
          action={
            <button
              onClick={runStats}
              disabled={loading}
              className="rounded-sm border border-brand/40 bg-brand-soft px-3 py-1.5 text-[12.5px] font-medium text-brand hover:bg-brand/20"
            >
              Compute
            </button>
          }
        />
        <CardBody>
          {loading && <Spinner label="Computing statistics…" />}
          <InlineError message={error} />
          {!stats && !loading && (
            <p className="text-[12.5px] text-ink-muted">
              Click Compute to generate statistics for the selected columns.
            </p>
          )}
          {stats && stats.columns.length > 0 && (
            <div className="flex flex-col gap-5">
              <Table
                columns={[
                  { key: "column", label: "Column" },
                  { key: "mean", label: "Mean" },
                  { key: "std", label: "Std dev" },
                  { key: "min", label: "Min" },
                  { key: "25%", label: "p25" },
                  { key: "50%", label: "Median" },
                  { key: "75%", label: "p75" },
                  { key: "max", label: "Max" },
                ]}
                rows={stats.columns.map((c) => ({
                  column: c,
                  mean: formatNumber(stats.describe[c].mean),
                  std: formatNumber(stats.describe[c].std),
                  min: formatNumber(stats.describe[c].min),
                  "25%": formatNumber(stats.describe[c]["25%"]),
                  "50%": formatNumber(stats.describe[c]["50%"]),
                  "75%": formatNumber(stats.describe[c]["75%"]),
                  max: formatNumber(stats.describe[c].max),
                }))}
              />
              <CorrelationHeatmap columns={stats.columns} correlation={stats.correlation} />
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function CorrelationHeatmap({ columns, correlation }) {
  function cellColor(v) {
    if (v === null || v === undefined) return "transparent";
    const intensity = Math.min(Math.abs(v), 1);
    const color = v >= 0 ? "47,169,160" : "224,97,91";
    return `rgba(${color}, ${0.08 + intensity * 0.55})`;
  }

  return (
    <div className="overflow-x-auto">
      <table className="border-collapse text-[11.5px]">
        <thead>
          <tr>
            <th className="px-2 py-1" />
            {columns.map((c) => (
              <th key={c} className="px-2 py-1 font-mono font-normal text-ink-faint">
                {c.slice(0, 10)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {columns.map((row) => (
            <tr key={row}>
              <td className="whitespace-nowrap px-2 py-1 font-mono text-ink-muted">{row}</td>
              {columns.map((col) => (
                <td
                  key={col}
                  className="px-2 py-1 text-center font-mono text-ink"
                  style={{ background: cellColor(correlation[row]?.[col]) }}
                >
                  {formatNumber(correlation[row]?.[col], 2)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
