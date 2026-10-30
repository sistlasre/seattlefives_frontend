import { useState } from "react";
import { useParams } from "react-router-dom";
import { CalendarClock, CalendarDays, MapPin } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { calendarSubscriptionURL, pathPart, safeURL } from "@/lib/api";
import { dateOnly, seattleTime } from "@/lib/format";
import type { Game, League, Team } from "@/lib/types";
import { RegistrationForm } from "@/components/RegistrationForm";
import { QueryState } from "@/components/QueryState";
import { CalendarSubscription } from "@/components/CalendarSubscription";


export default function LeagueSchedulePage() {
  const { slug = "" } = useParams();
  const leagueQuery = useApi<League>(`/leagues/${pathPart(slug)}`, true);
  const league = leagueQuery.data;
  if (!league) return <main className="max-w-7xl mx-auto p-6 py-16"><QueryState loading={leagueQuery.loading} error={leagueQuery.error} retry={leagueQuery.reload} /></main>;
  const tournament = league.event_type === "tournament";
  const banner = league.banner;
  const partnerLogo = banner?.partner === "seattle_parks" ? "/seattle_parks_logo.png" : safeURL(banner?.image_url);
  return <main className="max-w-7xl mx-auto px-6 py-12">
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
        <VerboseSchedule key={league.id} slug={slug} leagueId={league.id} />
      </div>
    </div>
  </main>;
}

export function VerboseSchedule({ slug, leagueId }: { slug: string; leagueId: string }) {
  const [team, setTeam] = useState(""), [week, setWeek] = useState("");
  const teams = useApi<Team[]>(`/leagues/${pathPart(slug)}/teams`);
  const allGames = useApi<Game[]>(`/leagues/${pathPart(slug)}/games`);
  const query = new URLSearchParams();
  if (team) query.set("team_id", team);
  if (week) query.set("week", week);
  const filters = query.toString();
  const games = useApi<Game[]>(`/leagues/${pathPart(slug)}/games${filters ? `?${filters}` : ""}`);
  const weeks = [...new Set(allGames.data?.map(game => game.week) || [])].sort((a, b) => a - b);
  const teamName = (id: string) => teams.data?.find(item => item.id === id)?.name || "Team";
  const sorted = [...(games.data || [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const selectedTeam = !teams.error && teams.data?.find(item => item.id === team);
  const subscriptionURL = selectedTeam ? calendarSubscriptionURL(leagueId, selectedTeam.id) : "";
  return <section aria-labelledby="schedule-heading" className="space-y-5">
    <div className="flex flex-wrap justify-between items-center gap-4">
      <div className="flex items-center gap-3 mb-5"><CalendarClock className="text-primary" /><h2 id="schedule-heading" className="text-2xl font-bold">Schedule</h2></div>
      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          Team
          <select className="form-control mt-1" value={team} onChange={event => setTeam(event.target.value)}>
            <option value="">All teams</option>
            {teams.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="text-sm">
          Week
          <select className="form-control mt-1" value={week} onChange={event => setWeek(event.target.value)}>
            <option value="">All weeks</option>
            {weeks.map(item => <option key={item} value={item}>Week {item}</option>)}
          </select>
        </label>
      </div>
    </div>
    {selectedTeam && <CalendarSubscription key={subscriptionURL} url={subscriptionURL} teamName={selectedTeam.name} />}
    <QueryState loading={games.loading || teams.loading} error={games.error || teams.error || allGames.error} retry={() => { games.reload(); teams.reload(); allGames.reload(); }} />
    {!games.loading && !games.error && !sorted.length && <p className="panel p-5 text-muted-foreground">No games match these filters. Check again when the schedule is announced.</p>}
    {!games.loading && sorted.map(game => <article className="panel p-5" key={game.id}>
      <div className="flex justify-between flex-wrap gap-2 text-xs uppercase tracking-widest text-muted-foreground"><span>Week {game.week} · {seattleTime(game.starts_at)}</span><span className={game.status === "final" ? "text-primary" : ""}>{game.status}</span></div>
      <div className="flex items-center justify-between gap-4 my-4"><p className="font-bold">{teamName(game.home_team_id)} <span className="text-muted-foreground font-normal mx-2">vs</span> {teamName(game.away_team_id)}</p><p className="font-mono text-2xl whitespace-nowrap">{game.home_score ?? "—"} : {game.away_score ?? "—"}</p></div>
      <p className="text-sm text-muted-foreground">{game.location}{game.field ? ` · ${game.field}` : ""}</p>{game.notes && <p className="text-sm mt-2">{game.notes}</p>}
    </article>)}
  </section>;
}
