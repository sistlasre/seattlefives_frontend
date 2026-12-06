import { Link } from "react-router-dom";
import { Trophy } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { pathPart } from "@/lib/api";
import type { Standing } from "@/lib/types";
import { QueryState } from "@/components/QueryState";

const columns = [
  ["wins", "W", "Wins"], ["losses", "L", "Losses"], ["ties", "T", "Ties"],
  ["points_for", "PF", "Points For"], ["points_allowed", "PA", "Points Allowed"],
  ["point_differential", "PD", "Point Differential"],
] as const;

export function Standings({ slug, showPageLink = true }: { slug: string; showPageLink?: boolean }) {
  const query = useApi<Standing[]>(`/leagues/${pathPart(slug)}/standings`);
  return <section aria-labelledby="standings-heading" className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><Trophy className="text-primary" /><h2 id="standings-heading" className="text-2xl font-bold">Standings</h2></div>
      {showPageLink && <Link className="text-primary text-sm underline underline-offset-4" to={`/leagues/${pathPart(slug)}/standings`}>View full standings</Link>}
    </div>
    <p className="text-sm text-muted-foreground">Regular season only. Ranked by wins, ties, head-to-head, then point differential. Head-to-head requires a better record against every other tied team and is reapplied to remaining tied teams.</p>
    <QueryState loading={query.loading} error={query.error} retry={query.reload} />
    {!query.loading && !query.error && (!query.data?.length
      ? <p className="panel p-5 text-muted-foreground">Standings will appear once teams are announced.</p>
      : <div className="panel overflow-x-auto" role="region" aria-label="League standings" tabIndex={0}>
        <table className="w-full text-sm text-center">
          <caption className="sr-only">Regular-season standings. Select a team to view its schedule.</caption>
          <thead><tr className="bg-muted/50">
            <th scope="col" className="p-2">Team</th>
            {columns.map(([, short, full]) => <th scope="col" className="p-2 text-center" key={short}><abbr className="no-underline" title={full}>{short}</abbr></th>)}
          </tr></thead>
          <tbody>{query.data.map(row => <tr key={row.team_id} className="border-t border-border">
            <th scope="row" className="p-3 font-medium"><Link className="text-primary underline-offset-4" to={`/leagues/${pathPart(slug)}/schedule?${new URLSearchParams({ team_id: row.team_id })}`}>{row.name}</Link></th>
            {columns.map(([key]) => <td key={key} className="p-3 text-center tabular-nums">{key === "point_differential" && row[key] > 0 ? "+" : ""}{row[key]}</td>)}
          </tr>)}</tbody>
        </table>
      </div>)}
  </section>;
}
