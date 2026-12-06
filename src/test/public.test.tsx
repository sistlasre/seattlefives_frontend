import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Home from "@/pages/Home";
import LeaguePage from "@/pages/LeaguePage";
import { CondensedSchedule } from "@/components/Schedule";
import { safeURL } from "@/lib/api";
import { dateOnly, seattleTime } from "@/lib/format";
import { jsonResponse, league } from "./fixtures";

describe("public league experience", () => {
  it.each([true, false])("separates active, waitlist and substitutes with coed=%s", async coed => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      url.endsWith("/registrations") ? [
        { id: "a", display_name: "Active A.", gender: "man", status: "active" },
        { id: "w", display_name: "Waiting W.", gender: "woman", status: "waitlist" },
        { id: "s", display_name: "Sub S.", gender: "non-binary", status: "sublist" },
      ] : /\/(teams|games|standings)$/.test(url) ? [] : { ...league, coed, signup_count: 1, gender_capacities: coed ? { man: 2, woman: 1 } : {} },
    ))));
    render(<MemoryRouter initialEntries={["/leagues/fall-coed"]}><Routes><Route path="/leagues/:slug" element={<LeaguePage />} /></Routes></MemoryRouter>);
    await screen.findByText("Waiting W.");
    const pool = within(screen.getByRole("region", { name: "Player Pool" }));
    const waitlist = within(screen.getByRole("region", { name: "Waitlist" }));
    const substitutes = within(screen.getByRole("region", { name: "Substitute List" }));
    expect(pool.getByText("Active A.")).toBeInTheDocument();
    expect(pool.queryByText("Waiting W.")).not.toBeInTheDocument();
    expect(pool.queryByText("Sub S.")).not.toBeInTheDocument();
    expect(waitlist.getByText("Waiting W.")).toBeInTheDocument();
    expect(substitutes.getByText("Sub S.")).toBeInTheDocument();
    if (coed) {
      expect(waitlist.getAllByRole("heading")).toHaveLength(2);
      expect(waitlist.getByRole("heading", { name: /Female/ })).toBeInTheDocument();
      expect(substitutes.getAllByRole("heading")).toHaveLength(2);
      expect(substitutes.getByRole("heading", { name: /Non-binary/ })).toBeInTheDocument();
      expect(screen.getByRole("progressbar", { name: "Female capacity" })).toHaveAttribute("value", "0");
      fireEvent.change(screen.getByLabelText("Gender *"), { target: { value: "woman" } });
      expect(screen.getByRole("button", { name: "Join the league" })).toBeEnabled();
    } else {
      expect(waitlist.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
      expect(substitutes.queryByRole("heading", { level: 3 })).not.toBeInTheDocument();
    }
  });
  it.each(["", "seattle_parks"] as const)("shows custom banner text followed by the optional %j partner logo", async partner => {
    const banner = { enabled: true, text: "Join us on the field!", partner, image_url: "", link_url: "https://www.seattle.gov/parks" };
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      /\/(registrations|teams|games|standings)$/.test(url) ? [] : { ...league, banner },
    ))));
    render(<MemoryRouter initialEntries={["/leagues/fall-coed"]}><Routes><Route path="/leagues/:slug" element={<LeaguePage />} /></Routes></MemoryRouter>);
    const element = await screen.findByRole("complementary", { name: "Event banner" });
    const text = within(element).getByText(banner.text);
    expect(text).toHaveClass("font-bold", "text-xl", "md:text-3xl");
    expect(within(element).getByRole("link", { name: /Learn more/ })).toHaveAttribute("href", banner.link_url);
    expect(screen.queryByText("SEATTLE PARKS & RECREATION")).not.toBeInTheDocument();
    if (partner) {
      const logo = within(element).getByRole("img", { name: "Seattle Parks & Recreation" });
      expect(logo).toHaveAttribute("src", "/seattle_parks_logo.png");
      expect(text.nextElementSibling).toBe(logo);
      expect(text.parentElement).toHaveClass("flex", "items-center");
    } else {
      expect(within(element).queryByRole("img")).not.toBeInTheDocument();
    }
  });
  it.each([
    { enabled: false, text: "Hidden banner", partner: "seattle_parks" },
    { enabled: true, text: "   ", partner: "" },
  ])("hides disabled or empty banners: %j", async banner => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      /\/(registrations|teams|games|standings)$/.test(url) ? [] : { ...league, banner: { image_url: "", link_url: "", ...banner } },
    ))));
    render(<MemoryRouter initialEntries={["/leagues/fall-coed"]}><Routes><Route path="/leagues/:slug" element={<LeaguePage />} /></Routes></MemoryRouter>);
    await screen.findByRole("heading", { name: league.name });
    expect(screen.queryByRole("complementary", { name: "Event banner" })).not.toBeInTheDocument();
  });
  it("preserves legacy custom banner images without a hard-coded partner label", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      /\/(registrations|teams|games|standings)$/.test(url) ? [] : { ...league, banner: { enabled: true, text: "Our partner", image_url: "https://example.com/logo.png", link_url: "" } },
    ))));
    render(<MemoryRouter initialEntries={["/leagues/fall-coed"]}><Routes><Route path="/leagues/:slug" element={<LeaguePage />} /></Routes></MemoryRouter>);
    expect(await screen.findByRole("img", { name: "Event partner" })).toHaveAttribute("src", "https://example.com/logo.png");
    expect(screen.queryByText("SEATTLE PARKS & RECREATION")).not.toBeInTheDocument();
  });
  it.each(["league", "tournament"] as const)("shows one ungrouped player pool for a non-coed %s", async event_type => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      url.endsWith("/registrations") ? [{ id: "r1", display_name: "Alex E." }, { id: "r2", display_name: "Sam S.", gender: "woman" }]
        : /\/(teams|games|standings)$/.test(url) ? [] : { ...league, coed: false, event_type, gender_capacities: { man: 2 } },
    ))));
    render(<MemoryRouter initialEntries={["/leagues/fall-coed"]}><Routes><Route path="/leagues/:slug" element={<LeaguePage />} /></Routes></MemoryRouter>);
    await screen.findByText("Alex E.");
    expect(screen.getByText("Sam S.")).toBeInTheDocument();
    expect(screen.getByText("2 players")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Male|Female|Non-binary|Other/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("progressbar", { name: "Male capacity" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Gender *")).not.toBeInTheDocument();
  });
  it("shows one empty-state message for a non-coed player pool", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      /\/(registrations|teams|games|standings)$/.test(url) ? [] : { ...league, coed: false },
    ))));
    render(<MemoryRouter initialEntries={["/leagues/fall-coed"]}><Routes><Route path="/leagues/:slug" element={<LeaguePage />} /></Routes></MemoryRouter>);
    expect(await screen.findByText("No registrations yet.")).toBeInTheDocument();
    expect(screen.getAllByText("No registrations yet.")).toHaveLength(1);
  });
  it("refreshes capacity meters after signup without losing the success message", async () => {
    let registered = false;
    const fetcher = vi.fn().mockImplementation((url: string, request?: RequestInit) => {
      if (request?.method === "POST") { registered = true; return Promise.resolve(jsonResponse({ id: "new", status: "active" })); }
      return Promise.resolve(jsonResponse(url.endsWith("/registrations")
        ? registered ? [{ id: "new", display_name: "Alex E.", gender: "man" }] : []
        : /\/(teams|games|standings)$/.test(url) ? []
          : { ...league, form_fields: [], signup_count: registered ? 1 : 0, gender_capacities: { man: 2 } }));
    });
    vi.stubGlobal("fetch", fetcher);
    render(<MemoryRouter initialEntries={["/leagues/fall-coed"]}><Routes><Route path="/leagues/:slug" element={<LeaguePage />} /></Routes></MemoryRouter>);
    await screen.findByRole("button", { name: "Join the league" });
    fireEvent.change(screen.getByLabelText("First name *"), { target: { value: "Alex" } });
    fireEvent.change(screen.getByLabelText("Last name *"), { target: { value: "Example" } });
    fireEvent.change(screen.getByLabelText("Email *"), { target: { value: "alex@example.com" } });
    fireEvent.change(screen.getByLabelText("Gender *"), { target: { value: "man" } });
    fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await screen.findByText("1 players signed up");
    await screen.findByText("Alex E.");
    expect(screen.getByText("You’re in the Player Pool.")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Male capacity" })).toHaveAttribute("value", "1");
  });
  it("shows tournament dates, Player Pool, gender labels and configured capacity meters", async () => {
    const event = { ...league, event_type: "tournament", gender_capacities: { man: 2, woman: 0 }, start_date: "2026-11-15", end_date: "2026-11-15" };
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      url.endsWith("/registrations") ? [{ id: "r1", display_name: "Alex E.", gender: "man" }]
        : /\/(teams|games|standings)$/.test(url) ? [] : event,
    ))));
    render(<MemoryRouter initialEntries={["/leagues/fall-coed"]}><Routes><Route path="/leagues/:slug" element={<LeaguePage />} /></Routes></MemoryRouter>);
    await screen.findByRole("heading", { name: "Player Pool" });
    await screen.findByText("Alex E.");
    expect(screen.getByRole("heading", { name: "Tournament Day" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Male/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Female/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Non-binary/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Other/ })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Male capacity" })).toHaveAttribute("value", "1");
    expect(screen.getByRole("progressbar", { name: "Male capacity" })).toHaveAttribute("max", "2");
    expect(screen.getByText("0 / 0 · Full")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join the tournament" })).toBeInTheDocument();
    expect(screen.queryByText(/Gender group/)).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Other" })).toHaveValue("undisclosed");
  });
  it("loads real league collections and links to detail routes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(jsonResponse([league]))));
    render(<MemoryRouter><Home /></MemoryRouter>);
    const link = await screen.findByRole("link", { name: /Fall Coed/ });
    expect(link).toHaveAttribute("href", "/leagues/fall-coed");
    expect(screen.getByText("40 spots available")).toBeInTheDocument();
  });
  it("filters the weekly schedule locally and preserves zero scores", async () => {
    const game = {
      id: "g1", week: 2, starts_at: "2026-11-14T20:00:00Z", duration_minutes: 60, location: "Green Lake", field: "1",
      home_team_id: "t1", away_team_id: "t2", home_score: 0, away_score: 14, status: "final", notes: "Final whistle",
    };
    const fetcher = vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      url.endsWith("/teams") ? [{ id: "t1", name: "Evergreens", color: "#10b981" }, { id: "t2", name: "Sound", color: "#3b82f6" }] : [game],
    )));
    vi.stubGlobal("fetch", fetcher);
    render(<CondensedSchedule slug="fall-coed" leagueId={league.id} />);
    await screen.findByText("0 : 14");
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "t1" } });
    fireEvent.change(screen.getByLabelText("Week"), { target: { value: "2" } });
    expect(screen.getByLabelText("Week")).toHaveValue("2");
    expect(fetcher.mock.calls.every(([url]) => !url.includes("?"))).toBe(true);
    await screen.findByText("0 : 14");
    expect(screen.getByText(/12:00 PM PST/)).toBeInTheDocument();
  });
  it("limits outbound URLs and formats dates without timezone-shifting calendar days", () => {
    expect(safeURL("javascript:alert(1)")).toBeUndefined();
    expect(safeURL("data:text/html,<script>")).toBeUndefined();
    expect(safeURL("https://www.seattle.gov/parks")).toBe("https://www.seattle.gov/parks");
    expect(dateOnly("2026-01-01")).toBe("Jan 1, 2026");
    expect(seattleTime("2026-07-10T20:00:00Z")).toContain("PDT");
    expect(seattleTime("2026-12-10T20:00:00Z")).toContain("PST");
  });
});
