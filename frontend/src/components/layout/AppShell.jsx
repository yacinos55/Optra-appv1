import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Menu } from "lucide-react";

import Sidebar from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";

const TITLES = { optimize: "Optimize", analytics: "Analytics" };

// Left-sidebar app shell: persistent nav on md+ screens, slide-over drawer on phones.
export default function AppShell({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // Tab title follows the active module.
  useEffect(() => {
    const key = pathname.split("/")[1];
    document.title = TITLES[key] ? `OPTRA · ${TITLES[key]}` : "OPTRA";
  }, [pathname]);

  return (
    <div className="flex h-dvh w-full overflow-hidden">
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-border bg-card px-3 py-2 md:hidden">
          <Button variant="ghost" size="icon" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu />
          </Button>
          <span className="font-display text-[15px] font-semibold tracking-tight">OPTRA</span>
        </div>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
