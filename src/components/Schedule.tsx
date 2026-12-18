import { useState } from "react";
import { CalendarClock, Video } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { calendarSubscriptionURL, pathPart } from "@/lib/api";
import type { Game, Team } from "@/lib/types";
import { QueryState } from "@/components/QueryState";
import { CalendarSubscription } from "@/components/CalendarSubscription";
import { seattleTime } from "@/lib/format";

interface ScheduleProps {
  slug: string; leagueId: string; teamId?: string; onTeamChange?: (id: string) => void;
}

function opponentName(game: Game, side: "home" | "away", teams: Team[] | null) {
  return teams?.find(team => team.id === game[`${side}_team_id`])?.name
    || game[`${side}_team_label`] || "Team TBD";
}

export function CondensedSchedule({ slug, leagueId, showScheduleLink = true, teamId, onTeamChange }: ScheduleProps & { showScheduleLink?: boolean }) {
  const [localTeam, setLocalTeam] = useState(""), [week, setWeek] = useState("");
  const team = teamId ?? localTeam;
  const setTeam = onTeamChange ?? setLocalTeam;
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
  const selectedTeam = !teams.error && teams.data?.find(item => item.id === team);
  const subscriptionURL = selectedTeam ? calendarSubscriptionURL(leagueId, selectedTeam.id) : "";
  const loading = games.loading || teams.loading;
  const error = games.error || teams.error;

  return (
    <section aria-labelledby="schedule-heading" className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div className="mb-5">
          <div className="flex items-center gap-3">
            <CalendarClock className="text-primary" />
            <h2 id="schedule-heading" className="text-2xl font-bold">Schedule</h2>
          </div>
          {showScheduleLink && (
            <a href={`/leagues/${pathPart(slug)}/schedule`} className="inline-block mt-2 text-sm text-primary underline underline-offset-4 hover:opacity-80">
              View full schedule
            </a>
          )}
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
      {!loading && !error && weekGames.length > 0 && (
        <div className="panel overflow-x-auto" role="region" aria-label="Weekly schedule grid" tabIndex={0}>
          <table className="w-full border-collapse text-sm text-left">
            <caption className="sr-only">Week {selectedWeek} schedule. All times are Pacific.</caption>
            <thead>
              <tr className="bg-muted/50">
                <th scope="col" className="sticky left-0 z-10 bg-background p-3 border-b border-border min-w-36 text-center">Time (Pacific)</th>
                {fields.map(field => (
                  <th scope="col" key={field.key} className="p-3 border-b border-l border-border min-w-40 text-center">
                    {field.field ? (/^field\b/i.test(field.field) ? field.field : `Field ${field.field}`) : "Field TBD"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slots.map(slot => (
                <tr key={slot} className="border-b border-border last:border-b-0">
                  <th scope="row" className="sticky left-0 z-10 bg-background p-3 align-top font-medium text-center">
                    <time dateTime={new Date(slot).toISOString()}>
                      {new Date(slot).toLocaleTimeString("en-US", {
                        timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit", timeZoneName: "short",
                      })}
                    </time>
                  </th>
                  {fields.map(field => {
                    const matchups = cells.get(JSON.stringify([slot, field.key])) || [];
                    const highlighted = matchups.some(isSelectedTeamGame);
                    return (
                      <td key={field.key} className={`relative p-3 border-l border-border align-center${highlighted ? " bg-primary/10 ring-2 ring-inset ring-primary/60" : ""}`}>
                        {matchups.some(game => game.is_gow) && (
                          <Video className="absolute top-1 right-1 h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
                        )}
                        {matchups.length ? (
                          <div className="space-y-3">
                            {matchups.map(game => (
                              <article key={game.id} className="space-y-1">
                                {isSelectedTeamGame(game) && <span className="sr-only">Selected team's game</span>}
                                {game.is_playoff && <p className="text-primary text-xs font-bold text-center">Playoff</p>}
                                <p className={`text-center break-words ${game.is_gow ? "font-bold" : ""}`}>{opponentName(game, "home", teams.data)} <span className="text-muted-foreground font-normal">vs</span> {opponentName(game, "away", teams.data)}</p>
                                {game.home_score != null && game.away_score != null && <p className="font-mono text-center">{game.home_score} : {game.away_score}</p>}
                                {game.notes && <p className="text-xs text-muted-foreground break-words text-center">{game.notes}</p>}
                              </article>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground"><span aria-hidden="true">—</span><span className="sr-only">No game</span></span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function VerboseSchedule({ slug, leagueId, teamId, onTeamChange }: ScheduleProps) {
  const [localTeam, setLocalTeam] = useState(""), [week, setWeek] = useState("");
  const team = teamId ?? localTeam;
  const setTeam = onTeamChange ?? setLocalTeam;
  const teams = useApi<Team[]>(`/leagues/${pathPart(slug)}/teams`);
  const allGames = useApi<Game[]>(`/leagues/${pathPart(slug)}/games`);
  const query = new URLSearchParams();
  if (team) query.set("team_id", team);
  if (week) query.set("week", week);
  const filters = query.toString();
  const games = useApi<Game[]>(`/leagues/${pathPart(slug)}/games${filters ? `?${filters}` : ""}`);
  const weeks = [...new Set(allGames.data?.map(game => game.week) || [])].sort((a, b) => a - b);
  const weekDates = new Map((allGames.data || []).map(game => [game.week, new Date(game.starts_at).toLocaleDateString("en-US", {
    timeZone: "America/Los_Angeles", month: "short", day: "numeric",
  })]));
  const sorted = [...(games.data || [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const selectedTeam = !teams.error && teams.data?.find(item => item.id === team);
  const subscriptionURL = selectedTeam ? calendarSubscriptionURL(leagueId, selectedTeam.id) : "";
  return (
   <section aria-labelledby="schedule-heading" className="space-y-5">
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
            {weeks.map(item => <option key={item} value={item}>Week {item} - {weekDates.get(item)}</option>)}
          </select>
        </label>
      </div>
    </div>
    {selectedTeam && <CalendarSubscription key={subscriptionURL} url={subscriptionURL} teamName={selectedTeam.name} />}
    <QueryState loading={games.loading || teams.loading} error={games.error || teams.error || allGames.error} retry={() => { games.reload(); teams.reload(); allGames.reload(); }} />
    {!games.loading && !games.error && !sorted.length && <p className="panel p-5 text-muted-foreground">No games match these filters. Check again when the schedule is announced.</p>}
    {!games.loading && sorted.map(game => <article className="panel p-5" key={game.id}>
      <div className="flex justify-between flex-wrap gap-2 text-xs uppercase tracking-widest text-muted-foreground"><span>Week {game.week} · {seattleTime(game.starts_at)}{game.is_playoff && <strong className="text-primary ml-2">Playoff</strong>}</span><span className={game.status === "final" ? "text-primary" : ""}>{game.status}</span></div>
      <div className="flex items-center justify-between gap-4 my-4"><p className="font-bold">{opponentName(game, "home", teams.data)} <span className="text-muted-foreground font-normal mx-2">vs</span> {opponentName(game, "away", teams.data)}</p><p className="font-mono text-2xl whitespace-nowrap">{game.home_score ?? "—"} : {game.away_score ?? "—"}</p></div>
      <p className="text-sm text-muted-foreground">{game.location}{game.field ? ` · ${game.field}` : ""}</p>{game.notes && <p className="text-sm mt-2">{game.notes}</p>}
    </article>)}
   </section>);
}
