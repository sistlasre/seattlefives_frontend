import { Link } from "react-router-dom";
import { ArrowUpRight, Flag, Users, Zap } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { dateOnly } from "@/lib/format";
import { registrationAvailability } from "@/lib/registration";
import type { League } from "@/lib/types";
import { QueryState } from "@/components/QueryState";

export default function Home() {
  const { data: leagues, loading, error, reload } = useApi<League[]>("/leagues");
  const active = leagues?.filter(league => league.status !== "past") || [];
  return <main>
    <section className="hero relative overflow-hidden border-b border-border">
      <div className="field-lines absolute inset-0 pointer-events-none" aria-hidden="true" />
      <div className="relative max-w-7xl mx-auto px-6 py-20 md:py-32 grid md:grid-cols-[1.3fr_1fr] gap-14 items-center">
        <div>
          <p className="eyebrow mb-5">SEATTLE, WASHINGTON / FLAG FOOTBALL</p>
          <h1 className="text-6xl md:text-8xl font-bold tracking-tighter leading-[.95]">Find your<br /><span className="text-primary">next five.</span></h1>
          <p className="text-lg md:text-xl text-muted-foreground max-w-lg mt-7 leading-relaxed">Good football. Better community. Find a league or tournament, meet your team, and make the field your favorite place to be.</p>
          <div className="flex flex-wrap gap-3 mt-9">
            <a className="action-link bg-primary text-primary-foreground" href="#leagues">Find your game <ArrowUpRight size={18} /></a>
            <Link className="action-link border border-border bg-card" to="/draft">Draft central <ArrowUpRight size={18} /></Link>
          </div>
        </div>
        <div className="relative aspect-[4/3] rounded-3xl football-field border border-primary/30 shadow-2xl flex items-center justify-center" aria-hidden="true">
          <div className="absolute inset-5 border-2 border-white/20 rounded-xl" />
          <div className="text-center relative"><Flag className="w-16 h-16 mx-auto text-primary mb-3" /><span className="text-8xl font-black italic tracking-tighter">FIVES</span><p className="eyebrow text-white/60 mt-3">YOUR CITY. YOUR GAME.</p></div>
          <span className="absolute left-8 top-8 font-mono text-white/40 text-sm">SEA / 05</span>
        </div>
      </div>
    </section>
    <section id="leagues" className="max-w-7xl mx-auto px-6 py-16 scroll-mt-20">
      <div className="flex flex-wrap justify-between gap-4 items-end mb-8"><div><p className="eyebrow">GET IN THE GAME</p><h2 className="text-4xl font-bold mt-2">Leagues & tournaments</h2></div><p className="text-muted-foreground">Your next game starts here.</p></div>
      <QueryState loading={loading} error={error} retry={reload} />
      {!loading && !error && active.length === 0 && <div className="panel p-8"><h3 className="text-xl font-bold">The next season is taking shape.</h3><p className="text-muted-foreground mt-2">Check back for upcoming league announcements and registration.</p></div>}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {active.map(league => <Link key={league.id} to={`/leagues/${encodeURIComponent(league.slug)}`} className="panel group p-7 hover:border-primary/60 transition-colors flex flex-col">
          <div className="flex justify-between mb-6"><span className="tag">{league.coed ? "COED · " : ""}{league.event_type === "tournament" ? "TOURNAMENT" : "LEAGUE"} · {league.status.toUpperCase()}</span><ArrowUpRight className="text-muted-foreground group-hover:text-primary" /></div>
          <h3 className="text-2xl font-bold mb-3">{league.name}</h3>
          <p className="text-muted-foreground text-sm line-clamp-3 mb-6">{league.description}</p>
          <div className="mt-auto border-t border-border pt-5 space-y-2 text-sm">
            <p>{dateOnly(league.start_date)}{league.event_type !== "tournament" && <> — {dateOnly(league.end_date)}</>}</p>
            <p className="text-muted-foreground">{league.locations.map(location => location.name).join(" · ") || "Location to be announced"}</p>
            <p className={registrationAvailability(league) ? "text-muted-foreground" : "text-primary"}>{registrationAvailability(league) || `${Math.max(0, league.capacity - league.signup_count)} spots available`}</p>
          </div>
        </Link>)}
      </div>
      {!!leagues?.some(league => league.status === "past") && <details className="mt-10 panel p-5"><summary className="cursor-pointer">Past seasons</summary><ul className="mt-4 space-y-3">{leagues.filter(league => league.status === "past").map(league => <li key={league.id}><Link className="text-primary underline" to={`/leagues/${encodeURIComponent(league.slug)}`}>{league.name}</Link></li>)}</ul></details>}
    </section>
    <section className="border-t border-border bg-card/50">
      <div className="max-w-7xl mx-auto px-6 py-14 grid md:grid-cols-3 gap-10">
        {[{ icon: Flag, title: "A game for your city", text: "League details, field locations, and dates—all in one place." }, { icon: Users, title: "Find your people", text: "Register without creating an account. Join a team and get ready to play." }, { icon: Zap, title: "Follow every pick", text: "Captain queues, live draft boards, and the moment your team comes together." }].map(item => <div key={item.title}><item.icon className="text-primary mb-4" /><h3 className="text-xl font-bold">{item.title}</h3><p className="text-muted-foreground mt-3 leading-relaxed">{item.text}</p></div>)}
      </div>
    </section>
    <section className="max-w-7xl mx-auto px-6 py-14"><p className="eyebrow">FROM THE SIDELINES</p><h2 className="text-3xl font-bold mt-2">More than a scoreboard.</h2><p className="text-muted-foreground mt-4">League photos and stories will live here as our seasons get underway.</p></section>
  </main>;
}
