import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { dateOnly } from "@/lib/format";
import { registrationAvailability } from "@/lib/registration";
import type { League } from "@/lib/types";
import { QueryState } from "@/components/QueryState";
import HeroSection from "@/components/HeroSection";

export default function Home() {
  const { data: leagues, loading, error, reload } = useApi<League[]>("/leagues");
  const active = leagues?.filter(league => league.status !== "past") || [];
  return <main>
    <HeroSection />
    <section id="leagues" className="max-w-7xl mx-auto px-6 py-8 scroll-mt-20">
      <div className="flex flex-wrap justify-between gap-4 items-end mb-8"><div><h2 className="text-4xl font-bold mt-2">Leagues & Tournaments</h2></div></div>
      <QueryState loading={loading} error={error} retry={reload} />
      {!loading && !error && active.length === 0 && <div className="panel p-8"><h3 className="text-xl font-bold">The next season is taking shape.</h3><p className="text-muted-foreground mt-2">Check back for upcoming league announcements and registration.</p></div>}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {active.map(league => <Link key={league.id} to={`/leagues/${encodeURIComponent(league.slug)}`} className="panel group p-7 hover:border-primary/60 transition-colors flex flex-col">
          <div className="flex justify-between mb-6">
            <span className="tag">
                {league.status.toUpperCase()}{league.coed ? " COED " : " "}{league.event_type === "tournament" ? "TOURNAMENT" : "LEAGUE"}
            </span>
            <ArrowUpRight className="text-muted-foreground group-hover:text-primary" />
        </div>
          <h3 className="text-2xl font-bold mb-3">{league.name}</h3>
          <div className="mt-auto border-t border-border pt-5 space-y-2 text-sm">
            <p>{dateOnly(league.start_date)}{league.event_type !== "tournament" && <> — {dateOnly(league.end_date)}</>}</p>
            <p className="text-muted-foreground">{league.locations.map(location => location.name).join(" · ") || "TBD"}</p>
            <p className={registrationAvailability(league) ? "text-accent" : "text-primary"}>
                {registrationAvailability(league) || (league.signup_count >= league.capacity ? "At capacity · Join the waitlist" : null) ||
                    (() => {
                        const spots = Math.max(0, league.capacity - league.signup_count);
                        return `${spots} spot${spots === 1 ? "" : "s"} available`;
                    })()
                }
            </p>
          </div>
        </Link>)}
      </div>
      {!!leagues?.some(league => league.status === "past") && <details className="mt-10 panel p-5"><summary className="cursor-pointer">Past seasons</summary><ul className="mt-4 space-y-3">{leagues.filter(league => league.status === "past").map(league => <li key={league.id}><Link className="text-primary underline" to={`/leagues/${encodeURIComponent(league.slug)}`}>{league.name}</Link></li>)}</ul></details>}
    </section>
  </main>;
}
