import { Link, useParams } from "react-router-dom";
import { useApi } from "@/hooks/use-api";
import { pathPart } from "@/lib/api";
import type { League } from "@/lib/types";
import { QueryState } from "@/components/QueryState";
import { Standings } from "@/components/Standings";

export default function LeagueStandingsPage() {
  const { slug = "" } = useParams();
  const query = useApi<League>(`/leagues/${pathPart(slug)}`);
  if (!query.data) return <main className="max-w-7xl mx-auto p-6 py-16"><QueryState loading={query.loading} error={query.error} retry={query.reload} /></main>;
  return <main className="max-w-7xl mx-auto px-6 py-12 space-y-8">
    <nav aria-label="Breadcrumb" className="text-sm flex flex-wrap gap-2">
      <Link className="text-primary underline" to={`/leagues/${pathPart(slug)}`}>{query.data.name}</Link>
      <span aria-hidden="true">›</span><span aria-current="page">Standings</span>
    </nav>
    <h1 className="text-4xl md:text-6xl font-bold">{query.data.name}</h1>
    <Link className="inline-block text-primary underline" to={`/leagues/${pathPart(slug)}/schedule`}>View full schedule</Link>
    <Standings slug={slug} showPageLink={false} />
  </main>;
}
