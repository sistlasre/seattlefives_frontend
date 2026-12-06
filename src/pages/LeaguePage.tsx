import { useParams } from "react-router-dom";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { pathPart, safeURL } from "@/lib/api";
import { dateOnly, seattleTime } from "@/lib/format";
import type { Gender, League, PublicRegistration } from "@/lib/types";
import { genderLabels } from "@/lib/types";
import { RegistrationForm } from "@/components/RegistrationForm";
import { QueryState } from "@/components/QueryState";
import { CondensedSchedule } from "@/components/Schedule";
import { Standings } from "@/components/Standings";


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
        <Standings key={`standings-${league.id}`} slug={slug} />
        <CondensedSchedule key={league.id} slug={slug} leagueId={league.id} />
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
