import { useState } from "react";
import { useParams } from "react-router-dom";
import { CalendarClock, CalendarDays, MapPin, Users } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { calendarSubscriptionURL, pathPart, safeURL } from "@/lib/api";
import { dateOnly, seattleTime } from "@/lib/format";
import type { Game, Gender, League, PublicRegistration, Team } from "@/lib/types";
import { genderLabels } from "@/lib/types";
import { RegistrationForm } from "@/components/RegistrationForm";
import { QueryState } from "@/components/QueryState";
import { CalendarSubscription } from "@/components/CalendarSubscription";


export default function LeaguePage() {
  const { slug = "" } = useParams();
  const leagueQuery = useApi<League>(`/leagues/${pathPart(slug)}`, true);
  const rosterQuery = useApi<PublicRegistration[]>(`/leagues/${pathPart(slug)}/registrations`);
  const league = leagueQuery.data;
  if (!league) return <main className="max-w-7xl mx-auto p-6 py-16"><QueryState loading={leagueQuery.loading} error={leagueQuery.error} retry={leagueQuery.reload} /></main>;
  const count = league.signup_count;
  const activePlayers = rosterQuery.data?.filter(member => !member.status || member.status === "active");
  const tournament = league.event_type === "tournament";
  const banner = league.banner;
  const partnerLogo = banner?.partner === "seattle_parks" ? "/seattle_parks_logo.png" : safeURL(banner?.image_url);
  return <main className="max-w-7xl mx-auto px-6 py-12">
    <div className="border-b border-border pb-10 mb-10">
      <p className="eyebrow">{league.status} {league.coed ? "Coed Flag Football" : "Flag Football"} {tournament ? "Tournament" : "League"} </p>
      <h1 className="text-4xl md:text-6xl font-bold mt-4">{league.name}</h1>
      <p className="mt-6 text-lg text-muted-foreground whitespace-pre-line [&>a]:text-primary [&>a]:underline [&>a]:underline-offset-4 hover:[&>a]:opacity-80" dangerouslySetInnerHTML={{ __html: league.description }} />
    </div>
    {banner?.enabled && (banner.text.trim() || partnerLogo) && <aside aria-label="Event banner" className="panel mb-10 border-primary/40 bg-primary/10 p-5 md:p-8">
      <div className="flex items-center justify-center">
        {banner.text.trim() && <p className="min-w-0 text-xl md:text-3xl font-bold whitespace-pre-line break-words">{banner.text}</p>}
        {partnerLogo && <img src={partnerLogo} alt={banner.partner === "seattle_parks" ? "Seattle Parks & Recreation" : "Event partner"} className="w-28 sm:w-48 md:w-72 h-auto shrink-0 object-contain rounded-lg" loading="lazy" />}
      </div>
      {safeURL(banner.link_url) && <a href={safeURL(banner.link_url)} target="_blank" rel="noopener noreferrer" className="text-primary underline inline-block mt-4">Learn more <span className="sr-only">(opens in a new tab)</span></a>}
    </aside>}
    <div className="grid lg:grid-cols-[1fr_420px] gap-10 items-start">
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
        <section aria-labelledby="roster-heading">
          <div className="flex items-center gap-3 mb-5"><Users className="text-primary" /><h2 id="roster-heading" className="text-2xl font-bold">Player Pool</h2></div>
          <QueryState loading={rosterQuery.loading} error={rosterQuery.error} retry={rosterQuery.reload} />
          {!rosterQuery.loading && !rosterQuery.error && <PlayerList players={activePlayers || []} coed={league.coed} />}
        </section>
        {!rosterQuery.loading && !rosterQuery.error && <>
          <section aria-labelledby="waitlist-heading">
            <h2 id="waitlist-heading" className="text-2xl font-bold mb-5">Waitlist</h2>
            <PlayerList players={rosterQuery.data?.filter(member => member.status === "waitlist") || []} coed={league.coed} populatedOnly emptyMessage="No players on the waitlist yet." />
          </section>
          {!tournament && <section aria-labelledby="sublist-heading">
            <h2 id="sublist-heading" className="text-2xl font-bold mb-5">Substitute List</h2>
            <PlayerList players={rosterQuery.data?.filter(member => member.status === "sublist") || []} coed={league.coed} populatedOnly emptyMessage="No players on the substitute list yet." />
          </section>}
        </>}
        <Schedule key={league.id} slug={slug} leagueId={league.id} />
      </div>
      <aside className="panel p-6 md:p-8" id="register">
        <h2 className="text-3xl font-bold mt-2 mb-5">Registration</h2>
        <div className="mb-6"><div className="flex justify-between text-sm mb-2"><span>{count} players signed up</span><span className="text-muted-foreground">{league.capacity} capacity</span></div><progress className="w-full h-2 accent-green-500" value={Math.min(count, league.capacity)} max={Math.max(1, league.capacity)} aria-label="League capacity" /></div>
        {league.coed && Object.entries(league.gender_capacities || {}).map(([gender, limit]) => {
          const signedUp = activePlayers?.filter(member => member.gender === gender).length;
          const label = genderLabels[gender as Gender];
          return <div className="mb-4" key={gender}><div className="flex justify-between text-sm mb-2"><span>{label}</span><span>{signedUp ?? "…"} / {limit}{limit === 0 || (signedUp !== undefined && signedUp >= limit) ? " · Full" : ""}</span></div>{signedUp !== undefined && <progress className="w-full h-2 accent-green-500" value={limit === 0 ? 1 : Math.min(signedUp, limit!)} max={Math.max(1, limit!)} aria-label={`${label} capacity`} />}</div>;
        })}
        {(league.registration_starts_at || league.registration_ends_at) && <p className="text-sm text-muted-foreground mb-5">Registration window<br />{league.registration_starts_at && <>Opens {seattleTime(league.registration_starts_at)}<br /></>}{league.registration_ends_at && <>Closes {seattleTime(league.registration_ends_at)}</>}</p>}
        <RegistrationForm league={league} registrations={rosterQuery.data || []} rosterUnavailable={!rosterQuery.data || !!rosterQuery.error} onRegistered={() => { leagueQuery.reload(); rosterQuery.reload(); }} onFormChanged={() => { /* Do not erase entered answers; show refresh instruction. */ }} />
      </aside>
    </div>
  </main>;
}

function PlayerList({ players, coed, populatedOnly = false, emptyMessage = "No registrations yet." }: {
  players: PublicRegistration[]; coed: boolean; populatedOnly?: boolean; emptyMessage?: string;
}) {
  const names = (members: PublicRegistration[]) => <ul className="mt-4 grid grid-cols-2 gap-2 text-sm">{members.map(member => <li key={member.id}>{member.display_name}</li>)}</ul>;
  if (populatedOnly && !players.length) return <p className="panel p-5 text-sm text-muted-foreground">{emptyMessage}</p>;
  if (!coed) return <div className="panel p-5"><p className="font-bold">{players.length} players</p>{players.length ? names(players) : <p className="text-sm text-muted-foreground mt-3">{emptyMessage}</p>}</div>;
  return <div className="grid sm:grid-cols-2 gap-4">
    {(Object.keys(genderLabels) as Gender[]).map(gender => {
      const members = players.filter(member => member.gender === gender);
      if (populatedOnly && !members.length) return null;
      return <div className="panel p-5" key={gender}>
        <h3 className="font-bold flex justify-between">{genderLabels[gender]}<span className="text-muted-foreground">{members.length}</span></h3>
        {members.length ? names(members) : <p className="text-sm text-muted-foreground mt-3">No registrations yet</p>}
      </div>;
    })}
  </div>;
}
export function Schedule({ slug, leagueId }: { slug: string; leagueId: string }) {
  const [team, setTeam] = useState(""), [week, setWeek] = useState("");
  const teams = useApi<Team[]>(`/leagues/${pathPart(slug)}/teams`);
  const games = useApi<Game[]>(`/leagues/${pathPart(slug)}/games`);
  const weeks = [...new Set(games.data?.map(game => game.week) || [])].sort((a, b) => a - b);
  const weekDates = new Map((games.data || []).map(game => [game.week, new Date(game.starts_at).toLocaleDateString("en-US", {
    timeZone: "America/Los_Angeles", month: "short", day: "numeric",
  })]));
  const selectedWeek = weeks.some(item => String(item) === week) ? week : String(weeks[0] ?? "");
  const weekGames = (games.data || []).filter(game => String(game.week) === selectedWeek);
  const fieldKey = (game: Game) => JSON.stringify([game.location, game.field || ""]);
  const fields = [...new Map(weekGames.map(game => [fieldKey(game), {
    key: fieldKey(game), location: game.location, field: game.field || "",
  }])).values()].sort((a, b) => a.field.localeCompare(b.field, undefined, { numeric: true }) || a.location.localeCompare(b.location));
  const slots = [...new Set(weekGames.map(game => new Date(game.starts_at).getTime()))].sort((a, b) => a - b);
  const isSelectedTeamGame = (game: Game) => !!team && (game.home_team_id === team || game.away_team_id === team);
  const cells = new Map<string, Game[]>();
  for (const game of weekGames) {
    const key = JSON.stringify([new Date(game.starts_at).getTime(), fieldKey(game)]);
    cells.set(key, [...(cells.get(key) || []), game]);
  }
  const teamName = (id: string) => teams.data?.find(item => item.id === id)?.name || "Team";
  const selectedTeam = !teams.error && teams.data?.find(item => item.id === team);
  const subscriptionURL = selectedTeam ? calendarSubscriptionURL(leagueId, selectedTeam.id) : "";
  const loading = games.loading || teams.loading;
  const error = games.error || teams.error;
  return <section aria-labelledby="schedule-heading" className="space-y-5">
    <div className="flex flex-wrap justify-between items-center gap-4">
      <div className="mb-5">
        <div className="flex items-center gap-3"><CalendarClock className="text-primary" /><h2 id="schedule-heading" className="text-2xl font-bold">Schedule</h2></div>
        <a href={`/leagues/${pathPart(slug)}/schedule`} className="inline-block mt-2 text-sm text-primary underline underline-offset-4 hover:opacity-80">View full schedule</a>
      </div>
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
          <select className="form-control mt-1" value={selectedWeek} onChange={event => setWeek(event.target.value)} disabled={!weeks.length}>
            {!weeks.length && <option value="">No weeks available</option>}
            {weeks.map(item => <option key={item} value={item}>Week {item} - {weekDates.get(item)}</option>)}
          </select>
        </label>
      </div>
    </div>
    {selectedTeam && <CalendarSubscription key={subscriptionURL} url={subscriptionURL} teamName={selectedTeam.name} />}
    <QueryState loading={loading} error={error} retry={() => { games.reload(); teams.reload(); }} />
    {!loading && !error && !weekGames.length && <p className="panel p-5 text-muted-foreground">No games match these filters. Check again when the schedule is announced.</p>}
    {!loading && !error && weekGames.length > 0 && <div className="panel overflow-x-auto" role="region" aria-label="Weekly schedule grid" tabIndex={0}>
      <table className="w-full border-collapse text-sm text-left">
        <caption className="sr-only">Week {selectedWeek} schedule. All times are Pacific.</caption>
        <thead>
          <tr className="bg-muted/50">
            <th scope="col" className="sticky left-0 z-10 bg-background p-3 border-b border-border min-w-36 text-center">Time (Pacific)</th>
            {fields.map(field => <th scope="col" key={field.key} className="p-3 border-b border-l border-border min-w-40 text-center">
              {field.field ? (/^field\b/i.test(field.field) ? field.field : `Field ${field.field}`) : "Field TBD"}
            </th>)}
          </tr>
        </thead>
        <tbody>
          {slots.map(slot => <tr key={slot} className="border-b border-border last:border-b-0">
            <th scope="row" className="sticky left-0 z-10 bg-background p-3 align-top font-medium text-center">
              <time dateTime={new Date(slot).toISOString()}>{new Date(slot).toLocaleTimeString("en-US", {
                timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit", timeZoneName: "short",
              })}</time>
            </th>
            {fields.map(field => {
              const matchups = cells.get(JSON.stringify([slot, field.key])) || [];
              const highlighted = matchups.some(isSelectedTeamGame);
              return <td key={field.key} className={`p-3 border-l border-border align-top${highlighted ? " bg-primary/10 ring-2 ring-inset ring-primary/60" : ""}`}>
                {matchups.length ? <div className="space-y-3">{matchups.map(game => <article key={game.id} className="space-y-1">
                  {isSelectedTeamGame(game) && <span className="sr-only">Selected team's game</span>}
                  <p className="text-center break-words">{teamName(game.home_team_id)} <span className="text-muted-foreground font-normal">vs</span> {teamName(game.away_team_id)}</p>
                  {game.home_score != null && game.away_score != null && <p className="font-mono text-center">{game.home_score} : {game.away_score}</p>}
                  {game.notes && <p className="text-xs text-muted-foreground break-words text-center">{game.notes}</p>}
                </article>)}</div> : <span className="text-muted-foreground"><span aria-hidden="true">—</span><span className="sr-only">No game</span></span>}
              </td>;
            })}
          </tr>)}
        </tbody>
      </table>
    </div>}
  </section>;
}
