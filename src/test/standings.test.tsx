import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Standings } from "@/components/Standings";
import { CondensedSchedule, VerboseSchedule } from "@/components/Schedule";
import LeagueStandingsPage from "@/pages/LeagueStandingsPage";
import LeagueSchedulePage from "@/pages/LeagueSchedulePage";
import type { Game, Standing } from "@/lib/types";
import { jsonResponse, league } from "./fixtures";

const rows: Standing[] = [{
  rank: 1, team_id: "t1", name: "Evergreens", wins: 2, losses: 1, ties: 1,
  points_for: 35, points_allowed: 28, point_differential: 7,
}, {
  rank: 2, team_id: "t2", name: "Sound", wins: 1, losses: 2, ties: 1,
  points_for: 28, points_allowed: 35, point_differential: -7,
}];
const games: Game[] = [
  { id: "g1", week: 1, starts_at: "2026-11-14T20:00:00Z", duration_minutes: 60,
    location: "Green Lake", field: "1", home_team_id: "t1", away_team_id: "t2",
    home_score: 0, away_score: 7, status: "final", notes: "First week" },
  { id: "g2", week: 2, starts_at: "2026-11-21T20:00:00Z", duration_minutes: 60,
    location: "Green Lake", field: "1", home_team_id: "t2", away_team_id: "t3",
    home_score: null, away_score: null, status: "scheduled", notes: "Other teams" },
  { id: "g3", week: 3, starts_at: "2026-11-28T20:00:00Z", duration_minutes: 60,
    location: "Green Lake", field: "1", home_team_id: "t1", away_team_id: "",
    is_playoff: true, away_team_label: "#5 seed",
    home_score: null, away_score: null, status: "scheduled", notes: "Playoff week" },
];

function mockAPI() {
  const fetcher = vi.fn().mockImplementation((url: string) => {
    const parsed = new URL(url, "https://example.test");
    if (parsed.pathname.endsWith("/standings")) return Promise.resolve(jsonResponse(rows));
    if (parsed.pathname.endsWith("/teams")) return Promise.resolve(jsonResponse([
      { id: "t1", name: "Evergreens" }, { id: "t2", name: "Sound" }, { id: "t3", name: "Rain" },
    ]));
    if (parsed.pathname.endsWith("/games")) {
      const team = parsed.searchParams.get("team_id");
      return Promise.resolve(jsonResponse(games.filter(game => !team || [game.home_team_id, game.away_team_id].includes(team))));
    }
    return Promise.resolve(jsonResponse(league));
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}

describe("standings", () => {
  it("shows all requested columns and the authoritative backend order and ranks", async () => {
    mockAPI();
    render(<MemoryRouter><Standings slug="fall-coed" /></MemoryRouter>);
    const table = await screen.findByRole("table");
    expect(within(table).getAllByRole("columnheader").map(header => header.textContent))
      .toEqual(["Rank", "Team", "W", "L", "T", "PF", "PA", "PD"]);
    expect(within(table).getAllByRole("rowheader").map(header => header.textContent)).toEqual(["Evergreens", "Sound"]);
    expect(within(table).getByText("+7")).toBeInTheDocument();
    expect(within(table).getByText("-7")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Evergreens" })).toHaveAttribute("href", "/leagues/fall-coed/schedule?team_id=t1");
    expect(screen.getByRole("link", { name: "View full standings" })).toHaveAttribute("href", "/leagues/fall-coed/standings");
  });

  it("opens the selected team's schedule across weeks and preserves selection between layouts", async () => {
    const fetcher = mockAPI();
    render(<MemoryRouter initialEntries={["/leagues/fall-coed/standings"]}><Routes>
      <Route path="/leagues/:slug/standings" element={<LeagueStandingsPage />} />
      <Route path="/leagues/:slug/schedule" element={<LeagueSchedulePage />} />
    </Routes></MemoryRouter>);
    fireEvent.click(await screen.findByRole("link", { name: "Evergreens" }));
    await screen.findByText("Playoff week");
    expect(screen.getByText("First week")).toBeInTheDocument();
    expect(screen.queryByText("Other teams")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Team")).toHaveValue("t1");
    expect(screen.getByLabelText("Week")).toHaveValue("");
    expect(screen.getByRole("button", { name: "List View" })).toHaveAttribute("aria-pressed", "true");
    expect(fetcher.mock.calls.some(([url]) => url.includes("/games?team_id=t1"))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Grid View" }));
    await screen.findByRole("table");
    expect(screen.getByLabelText("Team")).toHaveValue("t1");
    expect(screen.getByText("Selected team's game")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "t2" } });
    fireEvent.click(screen.getByRole("button", { name: "List View" }));
    await screen.findByText("Other teams");
    expect(screen.getByLabelText("Team")).toHaveValue("t2");
    expect(screen.queryByText("Playoff week")).not.toBeInTheDocument();
  });

  it("shows an empty state only after loading", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse([])));
    render(<MemoryRouter><Standings slug="fall-coed" /></MemoryRouter>);
    expect(screen.queryByText(/Standings will appear/)).not.toBeInTheDocument();
    await screen.findByText(/Standings will appear/);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("retries failed standings requests", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ error: "Unavailable" }, 500))
      .mockResolvedValueOnce(jsonResponse(rows));
    vi.stubGlobal("fetch", fetcher);
    render(<MemoryRouter><Standings slug="fall-coed" /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await screen.findByRole("table");
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  });
});

describe("playoff schedules", () => {
  it.each([CondensedSchedule, VerboseSchedule])("renders custom opponents and playoff designation", async Component => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      url.includes("/teams") ? [] : [{
        ...games[2], home_team_id: "", home_team_label: "top seed",
      }],
    ))));
    render(<Component slug="fall-coed" leagueId="l1" />);
    expect(await screen.findByText("Playoff")).toBeInTheDocument();
    expect(screen.getByText(/top seed/)).toHaveTextContent("top seed vs #5 seed");
  });
});
