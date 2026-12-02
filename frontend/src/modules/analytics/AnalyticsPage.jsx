import { useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { IngestPanel } from "./features/IngestPanel";
import { ProcessPanel } from "./features/ProcessPanel";
import { AnalyzePanel } from "./features/AnalyzePanel";
import { ModelPanel } from "./features/ModelPanel";
import { ForecastPanel } from "./features/ForecastPanel";
import { api } from "./lib/api";

export default function AnalyticsPage() {
  const [stage, setStage] = useState("ingest");
  const [dataset, setDataset] = useState(null);
  const [processed, setProcessed] = useState(null);
  const [columnInfo, setColumnInfo] = useState(null);

  function handleDatasetLoaded(info) {
    setDataset(info);
    setProcessed(null);
    setColumnInfo(null);
    setStage("process");
  }

  function handleProcessed(result) {
    setProcessed(result);
    api.columns().then(setColumnInfo).catch(() => {});
  }

  const stageState = {
    ingest: dataset ? "done" : "pending",
    process: processed ? "done" : dataset ? "pending" : "pending",
    analyze: processed ? "done" : "pending",
    model: processed ? "pending" : "pending",
    forecast: processed ? "pending" : "pending",
  };

  return (
    <div className="flex h-full w-full overflow-hidden">
      <Sidebar active={stage} onSelect={setStage} stageState={stageState} datasetMeta={dataset} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header stage={stage} dataset={dataset} processed={processed} />
        <main className="flex-1 overflow-y-auto px-7 py-6">
          {stage === "ingest" && <IngestPanel dataset={dataset} onDatasetLoaded={handleDatasetLoaded} />}
          {stage === "process" && (
            <ProcessPanel dataset={dataset} processed={processed} onProcessed={handleProcessed} />
          )}
          {stage === "analyze" && <AnalyzePanel processed={processed} columnInfo={columnInfo} />}
          {stage === "model" && <ModelPanel processed={processed} columnInfo={columnInfo} />}
          {stage === "forecast" && <ForecastPanel processed={processed} columnInfo={columnInfo} />}
        </main>
      </div>
    </div>
  );
}
