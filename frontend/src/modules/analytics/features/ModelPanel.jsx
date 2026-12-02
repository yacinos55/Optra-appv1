import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { FlaskConical } from "lucide-react";
import { Card, CardBody, CardHeader } from "../components/ui/Card";
import { Select, MultiSelect } from "../components/ui/Select";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { EmptyState, InlineError, Metric, Spinner } from "../components/ui/Misc";
import { AXIS_PROPS, CHART_COLORS, TOOLTIP_STYLE } from "../components/charts/theme";
import { api } from "../lib/api";
import { formatNumber } from "../lib/utils";

export function ModelPanel({ processed, columnInfo }) {
  const allCols = columnInfo ? [...columnInfo.numeric, ...columnInfo.categorical] : [];
  const [target, setTarget] = useState("");
  const [features, setFeatures] = useState([]);
  const [task, setTask] = useState("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!target && columnInfo?.numeric?.length) {
      const guess = columnInfo.numeric.find((c) => /efficien|yield|target|output/i.test(c)) || columnInfo.numeric[columnInfo.numeric.length - 1];
      setTarget(guess);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnInfo]);

  useEffect(() => {
    if (!target || !columnInfo) return;
    const candidates = columnInfo.numeric.filter((c) => c !== target);
    setFeatures(candidates.slice(0, Math.min(6, candidates.length)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  async function train() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.trainModel({ target, features, task });
      setResult(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  if (!processed) {
    return (
      <Card>
        <CardBody>
          <EmptyState
            icon={FlaskConical}
            title="Dataset not processed yet"
            description="Run the cleaning pipeline on the Process stage before training a model."
          />
        </CardBody>
      </Card>
    );
  }

  const featureOptions = allCols.filter((c) => c !== target);

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader
          title="Configure the model"
          subtitle="scikit-learn RandomForest, with an automatic linear baseline for regression"
        />
        <CardBody className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Target column">
              <Select value={target} onChange={(e) => setTarget(e.target.value)}>
                {allCols.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Task">
              <Select value={task} onChange={(e) => setTask(e.target.value)}>
                <option value="auto">Auto-detect</option>
                <option value="regression">Regression</option>
                <option value="classification">Classification</option>
              </Select>
            </Field>
          </div>

          <Field label="Feature columns">
            <MultiSelect options={featureOptions} selected={features} onChange={setFeatures} />
          </Field>

          <div>
            <Button variant="primary" onClick={train} disabled={loading || !target || features.length === 0}>
              Train model
            </Button>
          </div>

          {loading && <Spinner label="Training on an 80/20 train-test split…" />}
          <InlineError message={error} />
        </CardBody>
      </Card>

      {result && (
        <>
          <Card>
            <CardHeader
              title="Result"
              subtitle={`${result.metrics.model} · ${result.task} · trained on ${result.n_train} rows, tested on ${result.n_test}`}
              action={<Badge tone={result.task === "regression" ? "brand" : "amber"}>{result.task}</Badge>}
            />
            <CardBody>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {result.task === "regression" ? (
                  <>
                    <Metric label="R²" value={formatNumber(result.metrics.r2, 3)} />
                    <Metric label="MAE" value={formatNumber(result.metrics.mae, 3)} />
                    <Metric label="RMSE" value={formatNumber(result.metrics.rmse, 3)} />
                    {result.baseline_metrics && (
                      <>
                        <Metric label="Baseline R² (linear)" value={formatNumber(result.baseline_metrics.r2, 3)} />
                        <Metric label="Baseline MAE (linear)" value={formatNumber(result.baseline_metrics.mae, 3)} />
                        <Metric label="Baseline RMSE (linear)" value={formatNumber(result.baseline_metrics.rmse, 3)} />
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <Metric label="Accuracy" value={formatNumber(result.metrics.accuracy, 3)} />
                    <Metric label="F1 (weighted)" value={formatNumber(result.metrics.f1_weighted, 3)} />
                  </>
                )}
              </div>
            </CardBody>
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader title="Feature importance" subtitle="From the trained RandomForest" />
              <CardBody>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer>
                    <BarChart
                      data={result.feature_importances}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="2 4" horizontal={false} />
                      <XAxis type="number" {...AXIS_PROPS} />
                      <YAxis
                        type="category"
                        dataKey="feature"
                        {...AXIS_PROPS}
                        width={140}
                        tick={{ ...AXIS_PROPS.tick, fontSize: 11 }}
                      />
                      <Tooltip {...TOOLTIP_STYLE} />
                      <Bar dataKey="importance" radius={[0, 2, 2, 0]}>
                        {result.feature_importances.map((_, i) => (
                          <Cell key={i} fill={i === 0 ? CHART_COLORS.brand : CHART_COLORS.blue} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>

            {result.task === "regression" && (
              <Card>
                <CardHeader title="Predicted vs. actual" subtitle="Held-out test set" />
                <CardBody>
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer>
                      <ScatterChart margin={{ top: 4, right: 20, left: -8, bottom: 0 }}>
                        <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="2 4" />
                        <XAxis type="number" dataKey="actual" name="Actual" {...AXIS_PROPS} />
                        <YAxis type="number" dataKey="predicted" name="Predicted" {...AXIS_PROPS} width={56} />
                        <Tooltip {...TOOLTIP_STYLE} cursor={{ strokeDasharray: "2 4" }} />
                        <ReferenceLine
                          segment={diagonalEndpoints(result.predictions_sample)}
                          stroke={CHART_COLORS.axis}
                          strokeDasharray="3 3"
                        />
                        <Scatter data={result.predictions_sample} fill={CHART_COLORS.brand} fillOpacity={0.65} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                </CardBody>
              </Card>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function diagonalEndpoints(samples) {
  if (!samples?.length) return [{ x: 0, y: 0 }, { x: 1, y: 1 }];
  const vals = samples.flatMap((s) => [s.actual, s.predicted]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  return [
    { x: min, y: min },
    { x: max, y: max },
  ];
}

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] text-ink-muted">{label}</span>
      {children}
    </label>
  );
}
