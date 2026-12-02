import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import { TrendingUp, Lightbulb, Droplet, Factory } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "./ui/card";
import { Table, THead, TBody, TR, TH, TD } from "./ui/table";
import { Badge } from "./ui/badge";
import { Meter } from "./Meter";
import { fmtMoney, fmtNumber, fmtPct } from "../lib/utils";

const CRUDE_COLORS = ["#E3A42B", "#3FA7A1", "#C2542F", "#7FA7D4", "#9D7FD4"];
const COST_COLORS = ["#E3A42B", "#3FA7A1", "#C2542F", "#8A97A0"];

const tooltipStyle = {
  background: "#171D22",
  border: "1px solid #2A333B",
  borderRadius: 8,
  fontSize: 12,
  color: "#E8EDF0",
};

export function ResultsView({ solution }) {
  if (!solution) {
    return (
      <Card>
        <CardContent className="py-16 text-center text-base-400">
          Run the optimizer from the Model Builder tab to see results here.
        </CardContent>
      </Card>
    );
  }

  const {
    objective_profit,
    total_revenue,
    total_cost,
    crude_allocations,
    product_outputs,
    cost_breakdown,
    resource_utilization,
    cost_reduction_opportunities,
  } = solution;

  return (
    <div className="space-y-5">
      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Daily profit" value={fmtMoney(objective_profit)} tone="amber" icon={<TrendingUp size={16} />} />
        <KpiCard label="Revenue" value={fmtMoney(total_revenue)} tone="teal" />
        <KpiCard label="Total cost" value={fmtMoney(total_cost)} tone="rust" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Crude allocation */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Droplet size={15} className="text-amber" /> Crude allocation plan
              </CardTitle>
              <CardDescription>Optimal barrels/day of each crude to process.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={crude_allocations} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2A333B" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "#8A97A0", fontSize: 11 }} axisLine={{ stroke: "#2A333B" }} tickLine={false} />
                  <YAxis
                    dataKey="crude_name"
                    type="category"
                    tick={{ fill: "#B6C0C7", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={120}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v) => [`${fmtNumber(v)} bbl/day`, "Allocation"]}
                    cursor={{ fill: "rgba(227,164,43,0.08)" }}
                  />
                  <Bar dataKey="barrels_per_day" radius={[0, 4, 4, 0]}>
                    {crude_allocations.map((_, i) => (
                      <Cell key={i} fill={CRUDE_COLORS[i % CRUDE_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <Table className="mt-3">
              <THead>
                <TR>
                  <TH>Crude</TH>
                  <TH>bbl/day</TH>
                  <TH>% of availability</TH>
                </TR>
              </THead>
              <TBody>
                {crude_allocations.map((c) => (
                  <TR key={c.crude_id}>
                    <TD className="text-base-100">{c.crude_name}</TD>
                    <TD>{fmtNumber(c.barrels_per_day)}</TD>
                    <TD>
                      <Badge tone={c.pct_of_availability >= 99.5 ? "rust" : "neutral"}>
                        {fmtPct(c.pct_of_availability)}
                      </Badge>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>

        {/* Product outputs */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <Factory size={15} className="text-teal" /> Product output & revenue
              </CardTitle>
              <CardDescription>Barrels produced and revenue generated per product.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={product_outputs} margin={{ left: -16, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2A333B" vertical={false} />
                  <XAxis dataKey="product_name" tick={{ fill: "#8A97A0", fontSize: 11 }} axisLine={{ stroke: "#2A333B" }} tickLine={false} />
                  <YAxis tick={{ fill: "#8A97A0", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v, name) => [name === "revenue" ? fmtMoney(v) : `${fmtNumber(v)} bbl/day`, name === "revenue" ? "Revenue" : "Output"]}
                    cursor={{ fill: "rgba(63,167,161,0.08)" }}
                  />
                  <Bar dataKey="barrels_per_day" fill="#3FA7A1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <Table className="mt-3">
              <THead>
                <TR>
                  <TH>Product</TH>
                  <TH>bbl/day</TH>
                  <TH>Revenue</TH>
                </TR>
              </THead>
              <TBody>
                {product_outputs.map((p) => (
                  <TR key={p.product_id}>
                    <TD className="text-base-100">{p.product_name}</TD>
                    <TD>{fmtNumber(p.barrels_per_day)}</TD>
                    <TD>{fmtMoney(p.revenue)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Cost breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Cost breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="h-44 w-44 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={cost_breakdown}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={42}
                      outerRadius={70}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {cost_breakdown.map((_, i) => (
                        <Cell key={i} fill={COST_COLORS[i % COST_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => fmtMoney(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-2">
                {cost_breakdown.map((cb, i) => (
                  <div key={cb.category} className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2 text-base-300">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: COST_COLORS[i % COST_COLORS.length] }} />
                      {cb.category}
                    </span>
                    <span className="tabular-nums text-base-100">{fmtMoney(cb.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Resource utilization */}
        <Card>
          <CardHeader>
            <CardTitle>Resource utilization</CardTitle>
            <CardDescription>Shadow prices show the marginal value of relaxing a binding constraint.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {resource_utilization.map((ru) => (
              <Meter
                key={ru.resource}
                label={ru.resource}
                used={ru.used}
                capacity={ru.capacity}
                pct={ru.pct_utilized}
                unit=""
                shadowPrice={ru.shadow_price}
              />
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Opportunities */}
      {cost_reduction_opportunities?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb size={15} className="text-amber" /> Cost-reduction opportunities
            </CardTitle>
            <CardDescription>Derived from the solver's shadow prices and allocation pattern.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cost_reduction_opportunities.map((o) => (
              <div key={o.title} className="rounded-lg border border-amber/20 bg-amber/5 p-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <Badge tone="amber">{o.category}</Badge>
                  <span className="text-[12px] font-semibold text-amber-soft tabular-nums">
                    +{fmtMoney(o.estimated_daily_impact)}/d
                  </span>
                </div>
                <h4 className="text-[13px] font-medium text-base-100">{o.title}</h4>
                <p className="mt-1 text-[12px] leading-relaxed text-base-400">{o.detail}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function KpiCard({ label, value, tone, icon }) {
  const toneClasses = {
    amber: "text-amber-soft",
    teal: "text-teal-soft",
    rust: "text-[#E8926F]",
  };
  return (
    <Card>
      <CardContent className="pt-5">
        <div className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-wide text-base-500">
          {icon}
          {label}
        </div>
        <div className={`mt-1.5 font-display text-2xl font-semibold tabular-nums ${toneClasses[tone]}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
