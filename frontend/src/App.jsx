import { BrowserRouter } from "react-router-dom";

import AppShell from "@/components/layout/AppShell";
import ModuleHost from "@/components/layout/ModuleHost";

export default function App() {
  return (
    // `future` opts in to React Router v7 behaviour now, which also silences its console warnings.
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppShell>
        <ModuleHost />
      </AppShell>
    </BrowserRouter>
  );
}
