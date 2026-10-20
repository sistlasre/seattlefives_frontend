export function DraftFeedback({ error, connection, compact = false }: { error?: string; connection: string; compact?: boolean }) {
  return <div className={compact ? "mb-4 space-y-2" : "max-w-3xl mx-auto py-20 px-6 space-y-4"}>
    <p className="text-xs text-muted-foreground flex items-center gap-2" role="status">
      <span className={`h-2 w-2 rounded-full ${connection === "Live" ? "bg-primary" : "bg-amber-400"}`} />
      {connection}
    </p>
    {error && <p className="rounded-lg border border-red-400/40 p-4 text-red-300" role="alert">{error}</p>}
    {!compact && !error && <p>Loading draft…</p>}
  </div>;
}
