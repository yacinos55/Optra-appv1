import { useEffect, useState } from "react";
import { SlidersHorizontal, LineChart, GitCompare, Gauge, AlertTriangle, Loader2 } from "lucide-react";
import { Tabs } from "./components/ui/tabs";
import { Button } from "./components/ui/button";
import { ModelBuilder } from "./components/ModelBuilder";
import { ResultsView } from "./components/ResultsView";
import { ScenarioLab } from "./components/ScenarioLab";
import { api } from "./lib/api";

const TABS = [
  { value: "build", label: "Model Builder", icon: <SlidersHorizontal size={14} /> },
  { value: "results", label: "Results", icon: <LineChart size={14} /> },
  { value: "scenarios", label: "Scenarios", icon: <GitCompare size={14} /> },
];

export default function OptimizePage() {
  const [tab, setTab] = useState("build");
  const [model, setModel] = useState(null);
  const [solution, setSolution] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(false);
  const [scenarioLoading, setScenarioLoading] = useState(false);
  const [error, setError] = useState(null);
  const [savedModelId, setSavedModelId] = useState(null);

  useEffect(() => {
    api
      .getSampleModel()
      .then((m) => {
        setModel(m);
        setSavedModelId(m.id);
      })
      .catch((e) => setError(`Could not load sample model from the backend: ${e.message}`));
  }, []);

  async function persistModel() {
    // Create-or-update: the sample model already exists server-side (id "sample"),
    // any custom edits get saved under that same id via PUT.
    const payload = {
      name: model.name,
      crudes: model.crudes,
      products: model.products,
      constraints: model.constraints,
      cost_params: model.cost_params,
    };
    const saved = savedModelId
      ? await api.updateModel(savedModelId, payload)
      : await api.createModel(payload);
    setSavedModelId(saved.id);
    return saved;
  }

  async function handleRunOptimization() {
    setError(null);
    setLoading(true);
    try {
      const saved = await persistModel();
      const result = await api.optimize(saved.id);
      setSolution(result);
      setTab("results");
    } catch (e) {
      setError(e.message || "Optimization failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleRunScenarios(scenarioOverrides) {
    setError(null);
    setScenarioLoading(true);
    try {
      const saved = await persistModel();
      const result = await api.compareScenarios(saved.id, scenarioOverrides);
      setComparison(result);
    } catch (e) {
      setError(e.message || "Scenario comparison failed");
    } finally {
      setScenarioLoading(false);
    }
  }

  return (
    <div className="min-h-full bg-grid-fade">
      <Header onRun={handleRunOptimization} loading={loading} />

      <main className="mx-auto max-w-6xl px-6 pb-16 pt-6">
        <div className="mb-6 flex items-center justify-between">
          <Tabs tabs={TABS} active={tab} onChange={setTab} />
          {tab === "build" && (
            <Button onClick={handleRunOptimization} disabled={loading || !model}>
              {loading ? <Loader2 size={15} className="animate-spin" /> : <Gauge size={15} />}
              {loading ? "Solving…" : "Run optimization"}
            </Button>
          )}
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-rust/30 bg-rust/10 px-4 py-3 text-[13px] text-[#E8926F]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!model ? (
          <div className="py-24 text-center text-base-400">Loading sample refinery model…</div>
        ) : (
          <>
            {tab === "build" && <ModelBuilder model={model} setModel={setModel} />}
            {tab === "results" && <ResultsView solution={solution} />}
            {tab === "scenarios" && (
              <ScenarioLab model={model} onRun={handleRunScenarios} comparison={comparison} loading={scenarioLoading} />
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Header({ onRun, loading }) {
  return (
    <header className="border-b border-base-800 bg-base-950/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber/15 text-amber-soft">
            <Gauge size={18} />
          </div>
          <div>
            <h1 className="font-display text-[16px] font-semibold leading-none tracking-tight text-base-100">
              OPTRA <span className="text-base-500">/ Refining Optimization</span>
            </h1>
            <p className="mt-1 text-[12px] text-base-500">Crude allocation · cost analysis · scenario planning</p>
          </div>
        </div>
      </div>
    </header>
  );
}
