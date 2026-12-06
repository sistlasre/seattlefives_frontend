import { Component, lazy, Suspense, useEffect, type ErrorInfo, type ReactNode } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import { Toaster } from "@/components/ui/toaster";
import Home from "./pages/Home";
import LeaguePage from "./pages/LeaguePage";
import LeagueSchedulePage from "./pages/LeagueSchedulePage";
import LeagueStandingsPage from "./pages/LeagueStandingsPage";
import DraftEntry from "./pages/DraftEntry";
import JoinDraft from "./pages/JoinDraft";
const CaptainDraft = lazy(() => import("./pages/CaptainDraft"));
const DraftBoard = lazy(() => import("./pages/DraftBoard"));
const ModeratorDraft = lazy(() => import("./pages/ModeratorDraft"));
const RulesPage = lazy(() => import("./pages/RulesPage"));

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
    <SiteHeader key={location.key} />
    <div id="main-content" className="flex-1" tabIndex={-1}>
      <ErrorBoundary key={location.pathname}><Suspense fallback={<p className="p-12 text-center" role="status">Loading…</p>}><Routes>
        <Route path="/" element={<Home />} />
        <Route path="/rules" element={<RulesPage />} />
        <Route path="/leagues/:slug" element={<LeaguePage key={location.pathname} />} />
        <Route path="/leagues/:slug/schedule" element={<LeagueSchedulePage key={location.pathname} />} />
        <Route path="/leagues/:slug/standings" element={<LeagueStandingsPage key={location.pathname} />} />
        <Route path="/draft" element={<DraftEntry />} />
        <Route path="/draft/join" element={<JoinDraft />} />
        <Route path="/draft/captain/:inviteToken" element={<CaptainDraft key={location.pathname} />} />
        <Route path="/draft/board/:draftId" element={<DraftBoard key={location.pathname} />} />
        <Route path="/draft/moderator/:moderatorToken" element={<ModeratorDraft key={location.pathname} />} />
        <Route path="/draft/:inviteToken" element={<CaptainDraft key={location.pathname} />} />
        <Route path="*" element={<main className="max-w-5xl mx-auto px-6 py-20"><p className="eyebrow">404 / OFF THE FIELD</p><h1 className="text-4xl font-bold my-5">We couldn’t find that page.</h1><Link className="text-primary underline" to="/">Back to leagues</Link></main>} />
      </Routes></Suspense></ErrorBoundary>
    </div>
    <SiteFooter />
    <Toaster />
  </div>;
}
export default function App() { return <BrowserRouter><Site /></BrowserRouter>; }
