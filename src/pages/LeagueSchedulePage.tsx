import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CalendarDays, LayoutGrid, List, MapPin } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { pathPart, safeURL } from "@/lib/api";
import { dateOnly } from "@/lib/format";
import type { League } from "@/lib/types";
import { QueryState } from "@/components/QueryState";
import { VerboseSchedule, CondensedSchedule } from "@/components/Schedule";


export default function LeagueSchedulePage() {
  const { slug = "" } = useParams();
  const [search, setSearch] = useSearchParams();
  const teamId = search.get("team_id") || "";
  const [view, setView] = useState<"grid" | "list">(() => teamId ? "list" : "grid");
  const selectTeam = (id: string) => setSearch(current => {
    const next = new URLSearchParams(current);
    if (id) next.set("team_id", id); else next.delete("team_id");
    return next;
  }, { replace: true });
  const leagueQuery = useApi<League>(`/leagues/${pathPart(slug)}`, true);
  const league = leagueQuery.data;
  if (!league) return <main className="max-w-7xl mx-auto p-6 py-16"><QueryState loading={leagueQuery.loading} error={leagueQuery.error} retry={leagueQuery.reload} /></main>;
  const tournament = league.event_type === "tournament";
  const banner = league.banner;
  const partnerLogo = banner?.partner === "seattle_parks" ? "/seattle_parks_logo.png" : safeURL(banner?.image_url);
  return <main className="max-w-7xl mx-auto px-6 py-12">
    <nav aria-label="Breadcrumb" className="mb-6 text-sm">
      <ol className="flex flex-wrap items-center gap-2">
        <li><Link to={`/leagues/${pathPart(slug)}`} className="text-primary underline underline-offset-4 hover:opacity-80">{league.name}</Link></li>
        <li aria-hidden="true" className="text-muted-foreground">&rsaquo;</li>
        <li aria-current="page" className="text-muted-foreground">Schedule</li>
      </ol>
    </nav>
    <div className="border-b border-border pb-4 mb-4">
      <p className="eyebrow">{league.status} {league.coed ? "Coed Flag Football" : "Flag Football"} {tournament ? "Tournament" : "League"} </p>
      <h1 className="text-4xl md:text-6xl font-bold mt-4">{league.name}</h1>
    </div>
    {banner?.enabled && (banner.text.trim() || partnerLogo) && <aside aria-label="Event banner" className="panel mb-10 border-primary/40 bg-primary/10 p-5 md:p-8">
      <div className="flex items-center justify-center">
        {banner.text.trim() && <p className="min-w-0 text-xl md:text-3xl font-bold whitespace-pre-line break-words">{banner.text}</p>}
        {partnerLogo && <img src={partnerLogo} alt={banner.partner === "seattle_parks" ? "Seattle Parks & Recreation" : "Event partner"} className="w-28 sm:w-48 md:w-72 h-auto shrink-0 object-contain rounded-lg" loading="lazy" />}
      </div>
      {safeURL(banner.link_url) && <a href={safeURL(banner.link_url)} target="_blank" rel="noopener noreferrer" className="text-primary underline inline-block mt-4">Learn more <span className="sr-only">(opens in a new tab)</span></a>}
    </aside>}
    <div className="w-full space-y-10">
      <div className="space-y-10 min-w-0">
        <section className="grid md:grid-cols-2 gap-4" aria-label="League details">
          <div className="panel p-6">
            {/* Row container for icon and heading only */}
            <div className="flex items-center gap-3">
              <CalendarDays className="text-primary shrink-0" />
              <h2 className="text-lg font-bold">
                {tournament ? "Tournament Day" : "Session Dates"}
              </h2>
            </div>
            {/* Dates and notes start below on a new line */}
            <p className="mt-3">
              {dateOnly(league.start_date)}
              {!tournament && <><br />to {dateOnly(league.end_date)}</>}
            </p>
            <p className="text-sm text-muted-foreground mt-3 whitespace-pre-line">
              {league.schedule_notes}
            </p>
          </div>
          <div className="panel p-6">
            {/* Row container for icon and heading only */}
            <div className="flex items-center gap-3">
              <MapPin className="text-primary shrink-0" />
              <h2 className="text-lg font-bold">Location(s)</h2>
            </div>
            {league.locations.length ? league.locations.map((location, index) =>
              <div key={`${location.name}-${index}`} className="mt-3">
                <p className="font-medium">{location.name}</p>
                <p className="text-sm text-muted-foreground">{location.address}</p>
                {safeURL(location.map_url) &&
                  <a className="text-primary text-sm underline" href={safeURL(location.map_url)} target="_blank" rel="noopener noreferrer">
                    Open map <span className="sr-only">(opens in new tab)</span>
                  </a>
                }
              </div>
              ) : <p className="text-muted-foreground mt-3">Locations to be announced.</p>
            }
          </div>
        </section>
        <div className="space-y-5">
          <Link className="inline-block text-primary underline underline-offset-4" to={`/leagues/${pathPart(slug)}/standings`}>View standings</Link>
          <div role="group" aria-label="Schedule view" className="flex flex-wrap gap-2">
            {([
              { value: "grid", label: "Grid View", icon: LayoutGrid },
              { value: "list", label: "List View", icon: List },
            ] as const).map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${view === value ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground hover:bg-muted"}`}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          {view === "grid"
            ? <CondensedSchedule key={league.id} slug={slug} leagueId={league.id} showScheduleLink={false} teamId={teamId} onTeamChange={selectTeam} />
            : <VerboseSchedule key={league.id} slug={slug} leagueId={league.id} teamId={teamId} onTeamChange={selectTeam} />}
        </div>
      </div>
    </div>
  </main>;
}
