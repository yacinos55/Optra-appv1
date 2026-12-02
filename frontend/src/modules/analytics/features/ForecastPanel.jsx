import { useEffect, useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LineChart as LineChartIcon } from "lucide-react";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { Select } from "../components/ui/Select";
import { Button } from "../components/ui/Button";
import { EmptyState, InlineError, Metric, Spinner } from "../components/ui/Misc";
import { AXIS_PROPS, CHART_COLORS, TOOLTIP_STYLE } from "../components/charts/theme";
import { api } from "../lib/api";
import { formatNumber } from "../lib/utils";

export function ForecastPanel({ processed, columnInfo }) {
  const dateOptions = columnInfo?.datetime || [];
  const numericOptions = columnInfo?.numeric || [];

  const [dateColumn, setDateColumn] = useState("");
  const [valueColumn, setValueColumn] = useState("");
  const [periods, setPeriods] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!dateColumn && dateOptions.length) setDateColumn(dateOptions[0]);
    if (!valueColumn && numericOptions.length) {
      const guess = numericOptions.find((c) => /efficien|yield/i.test(c)) || numericOptions[0];
      setValueColumn(guess);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnInfo]);

  async function run() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.forecast({ date_column: dateColumn, value_column: valueColumn, periods: Number(periods) });
      setResult(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const chartData = useMemo(() => {
    if (!result) return [];
    const hist = result.historical.map((h) => ({
      date: h.date,
      actual: h.actual,
      fitted: h.fitted,
    }));
    const fc = result.forecast.map((f) => ({
      date: f.date,
      forecast: f.forecast,
      lower: f.lower,
      bandWidth: f.upper - f.lower,
    }));
    return [...hist, ...fc];
  }, [result]);

  if (!processed) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={LineChartIcon}
            title="Dataset not processed yet"
            description="Run the cleaning pipeline on the Process stage before forecasting."
          />
        </CardBody>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader title="Configure the forecast" subtitle="Holt-Winters exponential smoothing (level + trend + weekly seasonality)" />
        <CardBody className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Date column">
              <Select value={dateColumn} onChange={(e) => setDateColumn(e.target.value)}>
                {dateOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Value column">
              <Select value={valueColumn} onChange={(e) => setValueColumn(e.target.value)}>
                {numericOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Periods ahead">
              <input
                type="number"
                min={1}
                max={365}
                value={periods}
                onChange={(e) => setPeriods(e.target.value)}
                className="w-full rounded-sm border border-base-border bg-base-raised px-3 py-2 text-[13px] text-ink focus:border-brand focus:outline-none"
              />
            </Field>
          </div>
          <div>
            <Button variant="primary" onClick={run} disabled={loading || !dateColumn || !valueColumn}>
              Run forecast
            </Button>
          </div>
          {loading && <Spinner label="Fitting Holt-Winters parameters via grid search…" />}
          <InlineError message={error} />
        </CardBody>
      </Card>

      {result && (
        <>
          <Card>
            <CardHeader title="Backtest accuracy" subtitle={`Last ${result.backtest?.horizon ?? 0} points withheld and compared against the fit`} />
            <CardBody>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Metric label="MAE" value={formatNumber(result.backtest?.mae, 3)} />
                <Metric label="RMSE" value={formatNumber(result.backtest?.rmse, 3)} />
                <Metric
                  label="MAPE"
                  value={result.backtest?.mape_pct != null ? `${formatNumber(result.backtest.mape_pct, 2)}%` : "—"}
                />
              </div>
              <p className="mt-3 text-[12px] text-ink-faint">
                α = {formatNumber(result.params.alpha, 2)} · β = {formatNumber(result.params.beta, 2)}
                {result.params.gamma != null && <> · γ = {formatNumber(result.params.gamma, 2)}</>}
                {" · "}
                {result.method}
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="History & forecast" subtitle={`${valueColumn} — shaded band is the 95% forecast interval`} />
            <CardBody>
              <div className="h-[320px] w-full">
                <ResponsiveContainer>
                  <ComposedChart data={chartData} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="2 4" vertical={false} />
                    <XAxis dataKey="date" {...AXIS_PROPS} minTickGap={50} />
                    <YAxis {...AXIS_PROPS} width={56} domain={["auto", "auto"]} />
                    <Tooltip {...TOOLTIP_STYLE} />
                    <Area
                      dataKey="lower"
                      stackId="band"
                      stroke="none"
                      fill="transparent"
                      isAnimationActive={false}
                      legendType="none"
                      tooltipType="none"
                    />
                    <Area
                      dataKey="bandWidth"
                      stackId="band"
                      stroke="none"
                      fill={CHART_COLORS.amber}
                      fillOpacity={0.14}
                      isAnimationActive={false}
                      name="95% interval"
                    />
                    <Line type="monotone" dataKey="actual" stroke={CHART_COLORS.blue} dot={false} strokeWidth={1.4} name="Actual" />
                    <Line
                      type="monotone"
                      dataKey="fitted"
                      stroke={CHART_COLORS.brand}
                      dot={false}
                      strokeWidth={1}
                      strokeDasharray="2 2"
                      name="Fitted"
                    />
                    <Line type="monotone" dataKey="forecast" stroke={CHART_COLORS.amber} dot={false} strokeWidth={1.8} name="Forecast" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] text-ink-muted">{label}</span>
      {children}
    </label>
  );
}
