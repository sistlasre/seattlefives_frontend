import { Component, lazy, Suspense, useEffect, type ErrorInfo, type ReactNode } from "react";
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Flag } from "lucide-react";
import { Toaster } from "@/components/ui/toaster";
import Home from "./pages/Home";
import LeaguePage from "./pages/LeaguePage";
import DraftEntry from "./pages/DraftEntry";
import JoinDraft from "./pages/JoinDraft";
const CaptainDraft = lazy(() => import("./pages/CaptainDraft"));
const DraftBoard = lazy(() => import("./pages/DraftBoard"));
const ModeratorDraft = lazy(() => import("./pages/ModeratorDraft"));

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(_error: Error, _info: ErrorInfo) { /* Do not log errors containing route capabilities. */ }
  render() {
    return this.state.failed ? <main className="max-w-4xl mx-auto p-10"><h1 className="text-3xl font-bold">This page couldn’t load.</h1><p className="text-muted-foreground mt-4">Reload to try again. If this continues, contact your organizer.</p><button className="action-link bg-primary text-primary-foreground mt-6" onClick={() => window.location.reload()}>Reload page</button></main> : this.props.children;
  }
}

function Site() {
  const location = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);
  return <div className="min-h-screen flex flex-col">
    <a href="#main-content" className="skip-link">Skip to content</a>
    <header className="border-b border-border bg-background/95">
      <div className="max-w-7xl mx-auto px-6 min-h-20 flex justify-between gap-4 items-center">
        <Link className="flex items-center gap-3 font-black tracking-tight text-xl" to="/" aria-label="Seattle Fives home"><span className="rounded-lg p-2 text-primary-foreground"><img src="/seattle_fives_logo.png" alt="Seattle Fives" width={42} height={42} className="object-contain" /></span><span>SEATTLE<span className="text-primary">FIVES</span></span></Link>
        <nav aria-label="Main navigation" className="flex gap-4 md:gap-7 text-sm"><NavLink to="/" end className={({ isActive }) => isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"}>Leagues & tournaments</NavLink><NavLink to="/draft" className={({ isActive }) => isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"}>Draft</NavLink></nav>
      </div>
    </header>
    <div id="main-content" className="flex-1" tabIndex={-1}>
      <ErrorBoundary key={location.pathname}><Suspense fallback={<p className="p-12 text-center" role="status">Loading…</p>}><Routes>
        <Route path="/" element={<Home />} />
        <Route path="/leagues/:slug" element={<LeaguePage key={location.pathname} />} />
        <Route path="/draft" element={<DraftEntry />} />
        <Route path="/draft/join" element={<JoinDraft />} />
        <Route path="/draft/captain/:inviteToken" element={<CaptainDraft key={location.pathname} />} />
        <Route path="/draft/board/:draftId" element={<DraftBoard key={location.pathname} />} />
        <Route path="/draft/moderator/:moderatorToken" element={<ModeratorDraft key={location.pathname} />} />
        <Route path="/draft/:inviteToken" element={<CaptainDraft key={location.pathname} />} />
        <Route path="*" element={<main className="max-w-5xl mx-auto px-6 py-20"><p className="eyebrow">404 / OFF THE FIELD</p><h1 className="text-4xl font-bold my-5">We couldn’t find that page.</h1><Link className="text-primary underline" to="/">Back to leagues</Link></main>} />
      </Routes></Suspense></ErrorBoundary>
    </div>
    <footer className="border-t border-border"><div className="max-w-7xl mx-auto px-6 py-8 flex flex-wrap gap-4 justify-between text-sm text-muted-foreground"><p>Seattle Fives · Flag football. Your people.</p><p>Built for the game. Rooted in Seattle.</p></div></footer>
    <Toaster />
  </div>;
}
export default function App() { return <BrowserRouter><Site /></BrowserRouter>; }
