import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-mono text-sm text-base-500">404</p>
      <h1 className="font-display text-2xl font-semibold">Page not found</h1>
      <p className="max-w-sm text-sm text-muted-foreground">That address doesn&rsquo;t match any OPTRA module.</p>
      <div className="flex gap-2">
        <Button asChild>
          <Link to="/optimize">Optimize</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/analytics">Analytics</Link>
        </Button>
      </div>
    </div>
  );
}
