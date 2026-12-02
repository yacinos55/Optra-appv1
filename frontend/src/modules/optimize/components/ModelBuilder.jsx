import { Plus, Trash2, Droplet, Factory, Gauge, Coins } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { Input, Label, NumberField } from "./ui/input";

let uid = 0;
const nextId = (prefix) => `${prefix}_${Date.now().toString(36)}_${uid++}`;

export function ModelBuilder({ model, setModel }) {
  const updateCrude = (id, patch) =>
    setModel((m) => ({
      ...m,
      crudes: m.crudes.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));

  const updateYield = (crudeId, productId, value) =>
    setModel((m) => ({
      ...m,
      crudes: m.crudes.map((c) =>
        c.id === crudeId ? { ...c, yields: { ...c.yields, [productId]: value } } : c
      ),
    }));

  const addCrude = () =>
    setModel((m) => ({
      ...m,
      crudes: [
        ...m.crudes,
        {
          id: nextId("crude"),
          name: "New Crude",
          cost_per_bbl: 60,
          availability_bbl: 2000,
          yields: Object.fromEntries(m.products.map((p) => [p.id, 0])),
          energy_per_bbl: 15,
          raw_material_per_bbl: 0.1,
          labor_per_bbl: 1.2,
        },
      ],
    }));

  const removeCrude = (id) =>
    setModel((m) => ({ ...m, crudes: m.crudes.filter((c) => c.id !== id) }));

  const updateProduct = (id, patch) =>
    setModel((m) => ({
      ...m,
      products: m.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));

  const addProduct = () =>
    setModel((m) => {
      const id = nextId("product");
      return {
        ...m,
        products: [...m.products, { id, name: "New Product", price_per_bbl: 50, max_demand: 1000, min_demand: 0 }],
        crudes: m.crudes.map((c) => ({ ...c, yields: { ...c.yields, [id]: 0 } })),
      };
    });

  const removeProduct = (id) =>
    setModel((m) => ({
      ...m,
      products: m.products.filter((p) => p.id !== id),
      crudes: m.crudes.map((c) => {
        const { [id]: _drop, ...rest } = c.yields;
        return { ...c, yields: rest };
      }),
    }));

  const updateConstraints = (patch) =>
    setModel((m) => ({ ...m, constraints: { ...m.constraints, ...patch } }));

  const updateCostParams = (patch) =>
    setModel((m) => ({ ...m, cost_params: { ...m.cost_params, ...patch } }));

  return (
    <div className="space-y-5">
      {/* Model name */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-5">
          <div className="min-w-[280px] flex-1">
            <Label>Model name</Label>
            <Input value={model.name} onChange={(e) => setModel((m) => ({ ...m, name: e.target.value }))} />
          </div>
        </CardContent>
      </Card>

      {/* Crudes */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Droplet size={15} className="text-amber" /> Crude inputs
            </CardTitle>
            <CardDescription>
              Each crude is a decision variable the solver can run between 0 and its availability. Yields are the
              fraction of a barrel converted into each product.
            </CardDescription>
          </div>
          <Button variant="secondary" size="sm" onClick={addCrude}>
            <Plus size={14} /> Add crude
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {model.crudes.map((c) => (
            <div key={c.id} className="rounded-lg border border-base-700/60 bg-base-850/60 p-4">
              <div className="mb-3 flex items-center gap-3">
                <Input
                  value={c.name}
                  onChange={(e) => updateCrude(c.id, { name: e.target.value })}
                  className="max-w-xs font-medium"
                />
                <Button variant="ghost" size="sm" onClick={() => removeCrude(c.id)} className="ml-auto text-base-500 hover:text-rust">
                  <Trash2 size={14} />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <NumberField
                  label="Cost"
                  suffix="$/bbl"
                  value={c.cost_per_bbl}
                  onChange={(v) => updateCrude(c.id, { cost_per_bbl: v })}
                />
                <NumberField
                  label="Availability"
                  suffix="bbl/d"
                  value={c.availability_bbl}
                  onChange={(v) => updateCrude(c.id, { availability_bbl: v })}
                />
                <NumberField
                  label="Energy use"
                  suffix="kWh/bbl"
                  value={c.energy_per_bbl}
                  onChange={(v) => updateCrude(c.id, { energy_per_bbl: v })}
                />
                <NumberField
                  label="Raw material"
                  suffix="kg/bbl"
                  value={c.raw_material_per_bbl}
                  step="0.01"
                  onChange={(v) => updateCrude(c.id, { raw_material_per_bbl: v })}
                />
                <NumberField
                  label="Labor"
                  suffix="$/bbl"
                  value={c.labor_per_bbl}
                  onChange={(v) => updateCrude(c.id, { labor_per_bbl: v })}
                />
              </div>
              <div className="mt-3">
                <Label>Product yields (fraction of 1 bbl)</Label>
                <div className="flex flex-wrap gap-3">
                  {model.products.map((p) => (
                    <div key={p.id} className="w-28">
                      <span className="mb-1 block truncate text-[11px] text-base-500">{p.name}</span>
                      <Input
                        type="number"
                        min={0}
                        max={1}
                        step="0.01"
                        value={c.yields[p.id] ?? 0}
                        onChange={(e) => updateYield(c.id, p.id, Number(e.target.value))}
                      />
                    </div>
                  ))}
                </div>
                <YieldTotal yields={c.yields} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Products */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Factory size={15} className="text-teal" /> Product outputs
            </CardTitle>
            <CardDescription>Market price and demand caps for each refined product.</CardDescription>
          </div>
          <Button variant="secondary" size="sm" onClick={addProduct}>
            <Plus size={14} /> Add product
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {model.products.map((p) => (
            <div key={p.id} className="flex flex-wrap items-end gap-3 rounded-lg border border-base-700/60 bg-base-850/60 p-3">
              <Input value={p.name} onChange={(e) => updateProduct(p.id, { name: e.target.value })} className="max-w-[160px] font-medium" />
              <NumberField
                label="Price"
                suffix="$/bbl"
                value={p.price_per_bbl}
                onChange={(v) => updateProduct(p.id, { price_per_bbl: v })}
                className="w-32"
              />
              <NumberField
                label="Max demand"
                suffix="bbl/d"
                value={p.max_demand ?? ""}
                onChange={(v) => updateProduct(p.id, { max_demand: v === "" ? null : v })}
                className="w-32"
              />
              <NumberField
                label="Min demand"
                suffix="bbl/d"
                value={p.min_demand ?? 0}
                onChange={(v) => updateProduct(p.id, { min_demand: v })}
                className="w-32"
              />
              <Button variant="ghost" size="sm" onClick={() => removeProduct(p.id)} className="ml-auto text-base-500 hover:text-rust">
                <Trash2 size={14} />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Constraints + Costs */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gauge size={15} className="text-amber" /> Resource constraints
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3">
            <NumberField
              label="Equipment (distillation) capacity"
              suffix="bbl/d"
              value={model.constraints.equipment_capacity_bbl}
              onChange={(v) => updateConstraints({ equipment_capacity_bbl: v })}
            />
            <NumberField
              label="Energy capacity"
              suffix="kWh/d"
              value={model.constraints.energy_capacity}
              onChange={(v) => updateConstraints({ energy_capacity: v })}
            />
            <NumberField
              label="Raw material capacity"
              suffix="kg/d"
              value={model.constraints.raw_material_capacity}
              onChange={(v) => updateConstraints({ raw_material_capacity: v })}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins size={15} className="text-teal" /> Cost parameters
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3">
            <NumberField
              label="Energy cost"
              suffix="$/kWh"
              step="0.01"
              value={model.cost_params.energy_cost_per_unit}
              onChange={(v) => updateCostParams({ energy_cost_per_unit: v })}
            />
            <NumberField
              label="Raw material cost"
              suffix="$/kg"
              value={model.cost_params.raw_material_cost_per_unit}
              onChange={(v) => updateCostParams({ raw_material_cost_per_unit: v })}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function YieldTotal({ yields }) {
  const total = Object.values(yields).reduce((a, b) => a + (Number(b) || 0), 0);
  const over = total > 1.0001;
  return (
    <p className={`mt-1.5 text-[11px] ${over ? "text-rust" : "text-base-500"}`}>
      Total yield: {(total * 100).toFixed(1)}% of a barrel{over ? " — cannot exceed 100%" : ""}
    </p>
  );
}
