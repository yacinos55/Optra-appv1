import { Component, useRef } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import NotFound from "@/components/layout/NotFound";
import { Button } from "@/components/ui/button";
import OptimizePage from "@/modules/optimize/OptimizePage";
import AnalyticsPage from "@/modules/analytics/AnalyticsPage";

// Each module is one route. /optimize and /analytics (and anything below them) show the module.
const MODULES = [
  { key: "optimize", path: "/optimize", Page: OptimizePage },
  { key: "analytics", path: "/analytics", Page: AnalyticsPage },
];

const matches = (pathname, path) => pathname === path || pathname.startsWith(`${path}/`);

// A crash inside one module shouldn't blank the other one.
class ModuleBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error(`[OPTRA] ${this.props.name} module crashed:`, error, info?.componentStack);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-lg px-6 py-20 text-center">
        <h2 className="font-display text-xl font-semibold">The {this.props.name} module hit an error</h2>
        <p className="mt-2 break-words text-sm text-muted-foreground">{String(this.state.error?.message || this.state.error)}</p>
        <Button className="mt-5" onClick={() => this.setState({ error: null })}>
          Try again
        </Button>
      </div>
    );
  }
}

/**
 * Routing for the shell.
 *
 * A module page is mounted the first time its route is visited and then kept
 * mounted (just hidden) while you visit the other module. That way the model,
 * results and scenarios you built in Optimize -- or the dataset you loaded in
 * Analytics -- are still there when you come back, instead of resetting on
 * every navigation. Unknown URLs get a 404 and "/" redirects to /optimize.
 */
export default function ModuleHost() {
  const { pathname } = useLocation();
  const visited = useRef(new Set());
  const active = MODULES.find((m) => matches(pathname, m.path));
  if (active) visited.current.add(active.key);

  return (
    <>
      {MODULES.map(({ key, path, Page }) =>
        visited.current.has(key) ? (
          <div key={key} hidden={!matches(pathname, path)} className="h-full">
            <ModuleBoundary name={key === "optimize" ? "Optimize" : "Analytics"}>
              <Page />
            </ModuleBoundary>
          </div>
        ) : null
      )}
      {!active && (
        <Routes>
          <Route path="/" element={<Navigate to="/optimize" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      )}
    </>
  );
}
