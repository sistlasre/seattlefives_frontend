import { Button } from "./ui/button";
export function QueryState({ loading, error, retry }: { loading: boolean; error: string; retry?: () => void }) {
  if (error) return <div className="rounded-xl border border-red-400/30 p-6 space-y-3">
    <p className="text-red-300" role="alert">{error}</p>{retry && <Button variant="outline" onClick={retry}>Try again</Button>}
  </div>;
  return loading ? <p role="status" className="py-8 text-muted-foreground">Loading…</p> : null;
}
