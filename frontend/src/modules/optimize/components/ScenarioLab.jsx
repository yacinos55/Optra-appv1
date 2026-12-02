import { useState } from "react";
import { Plus, Trash2, Play, GitCompare } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label, NumberField } from "./ui/input";
import { Table, THead, TBody, TR, TH, TD } from "./ui/table";
import { Badge } from "./ui/badge";
import { fmtMoney, fmtNumber } from "../lib/utils";

let uid = 0;
const nextId = () => `scn_${Date.now().toString(36)}_${uid++}`;

const BAR_COLORS = ["#8A97A0", "#E3A42B", "#3FA7A1", "#C2542F", "#7FA7D4"];

const tooltipStyle = {
  background: "#171D22",
  border: "1px solid #2A333B",
  borderRadius: 8,
  fontSize: 12,
  color: "#E8EDF0",
};

function emptyScenario(index) {
  return {
    key: nextId(),
    name: `Scenario ${index}`,
    equipment_capacity_bbl: "",
    energy_capacity: "",
    raw_material_capacity: "",
    energy_cost_per_unit: "",
    raw_material_cost_per_unit: "",
  };
}

export function ScenarioLab({ model, onRun, comparison, loading }) {
  const [scenarios, setScenarios] = useState([emptyScenario(1), emptyScenario(2)]);

  const addScenario = () => setScenarios((s) => [...s, emptyScenario(s.length + 1)]);
  const removeScenario = (key) => setScenarios((s) => s.filter((sc) => sc.key !== key));
  const updateScenario = (key, patch) =>
    setScenarios((s) => s.map((sc) => (sc.key === key ? { ...sc, ...patch } : sc)));

  const handleRun = () => {
    const payload = scenarios.map((sc) => {
      const out = { name: sc.name };
      for (const field of [
        "equipment_capacity_bbl",
        "energy_capacity",
        "raw_material_capacity",
        "energy_cost_per_unit",
        "raw_material_cost_per_unit",
      ]) {
        if (sc[field] !== "" && sc[field] !== null && sc[field] !== undefined) {
          out[field] = Number(sc[field]);
        }
      }
      return out;
    });
    onRun(payload);
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <GitCompare size={15} className="text-amber" /> Scenario definitions
            </CardTitle>
            <CardDescription>
              Each scenario overrides one or more constraints/costs on top of the current model. Leave a field blank
              to keep the base value. The baseline (current model, unmodified) is always included automatically.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={addScenario}>
              <Plus size={14} /> Add scenario
            </Button>
            <Button size="sm" onClick={handleRun} disabled={loading || scenarios.length === 0}>
              <Play size={14} /> {loading ? "Running…" : "Compare scenarios"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {scenarios.map((sc) => (
            <div key={sc.key} className="rounded-lg border border-base-700/60 bg-base-850/60 p-4">
              <div className="mb-3 flex items-center gap-3">
                <Label className="mb-0 shrink-0">Name</Label>
                <Input value={sc.name} onChange={(e) => updateScenario(sc.key, { name: e.target.value })} className="max-w-xs" />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeScenario(sc.key)}
                  className="ml-auto text-base-500 hover:text-rust"
                  disabled={scenarios.length <= 1}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <NumberField
                  label="Equipment capacity"
                  suffix="bbl/d"
                  value={sc.equipment_capacity_bbl}
                  onChange={(v) => updateScenario(sc.key, { equipment_capacity_bbl: v })}
                />
                <NumberField
                  label="Energy capacity"
                  suffix="kWh/d"
                  value={sc.energy_capacity}
                  onChange={(v) => updateScenario(sc.key, { energy_capacity: v })}
                />
                <NumberField
                  label="Raw material cap."
                  suffix="kg/d"
                  value={sc.raw_material_capacity}
                  onChange={(v) => updateScenario(sc.key, { raw_material_capacity: v })}
                />
                <NumberField
                  label="Energy cost"
                  suffix="$/kWh"
                  step="0.01"
                  value={sc.energy_cost_per_unit}
                  onChange={(v) => updateScenario(sc.key, { energy_cost_per_unit: v })}
                />
                <NumberField
                  label="Raw material cost"
                  suffix="$/kg"
                  value={sc.raw_material_cost_per_unit}
                  onChange={(v) => updateScenario(sc.key, { raw_material_cost_per_unit: v })}
                />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {comparison && <ComparisonResults comparison={comparison} />}
    </div>
  );
}

function ComparisonResults({ comparison }) {
  const chartData = comparison.comparison_table.map((row) => ({
    scenario: row.scenario,
    profit: row.profit,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Scenario comparison</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ left: -8, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A333B" vertical={false} />
              <XAxis dataKey="scenario" tick={{ fill: "#8A97A0", fontSize: 11 }} axisLine={{ stroke: "#2A333B" }} tickLine={false} />
              <YAxis tick={{ fill: "#8A97A0", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${Math.round(v / 1000)}k`} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => fmtMoney(v)} cursor={{ fill: "rgba(227,164,43,0.06)" }} />
              <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <Table className="mt-4">
          <THead>
            <TR>
              <TH>Scenario</TH>
              <TH>Profit/day</TH>
              <TH>Revenue</TH>
              <TH>Total cost</TH>
              <TH>Throughput (bbl/d)</TH>
              <TH>Δ vs baseline</TH>
            </TR>
          </THead>
          <TBody>
            {comparison.comparison_table.map((row) => (
              <TR key={row.scenario}>
                <TD className="text-base-100">{row.scenario}</TD>
                <TD>{fmtMoney(row.profit)}</TD>
                <TD>{fmtMoney(row.revenue)}</TD>
                <TD>{fmtMoney(row.total_cost)}</TD>
                <TD>{fmtNumber(row.throughput_bbl)}</TD>
                <TD>
                  {row.scenario === "Baseline" ? (
                    <span className="text-base-500">—</span>
                  ) : (
                    <Badge tone={row.profit_delta_vs_baseline >= 0 ? "teal" : "rust"}>
                      {row.profit_delta_vs_baseline >= 0 ? "+" : ""}
                      {fmtMoney(row.profit_delta_vs_baseline)} ({row.profit_delta_pct}%)
                    </Badge>
                  )}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </CardContent>
    </Card>
  );
}
