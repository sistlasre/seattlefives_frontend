import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import LeagueSchedulePage from "@/pages/LeagueSchedulePage";
import { jsonResponse, league } from "./fixtures";

function renderSchedule(empty = false) {
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
    url.includes("/teams") ? [
      { id: "t1", name: "Evergreens" }, { id: "t2", name: "Sound" },
    ] : url.includes("/games") ? empty ? [] : [{
      id: "g1", week: 1, starts_at: "2026-11-14T20:00:00Z", duration_minutes: 60,
      location: "Green Lake", field: "2", home_team_id: "t1", away_team_id: "t2",
      home_score: 0, away_score: 7, status: "final", notes: "Opening game",
    }] : league,
  ))));
  render(<MemoryRouter initialEntries={["/leagues/fall-coed/schedule"]}>
    <Routes>
      <Route path="/leagues/:slug/schedule" element={<LeagueSchedulePage />} />
      <Route path="/leagues/:slug" element={<h1>League details page</h1>} />
    </Routes>
  </MemoryRouter>);
}

describe("league schedule view switch", () => {
  it("provides a breadcrumb back to the league page", async () => {
    renderSchedule();
    const breadcrumb = await screen.findByRole("navigation", { name: "Breadcrumb" });
    const link = within(breadcrumb).getByRole("link", { name: league.name });
    expect(link).toHaveAttribute("href", "/leagues/fall-coed");
    expect(within(breadcrumb).getByText("Schedule")).toHaveAttribute("aria-current", "page");

    fireEvent.click(link);
    expect(await screen.findByRole("heading", { name: "League details page" })).toBeInTheDocument();
  });
  it("defaults to the list and switches to the grid and back", async () => {
    renderSchedule();
    await screen.findByText("Opening game");
    const grid = screen.getByRole("button", { name: "Grid View" });
    const list = screen.getByRole("button", { name: "List View" });
    expect(list).toHaveAttribute("aria-pressed", "true");
    expect(grid).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("option", { name: "All weeks" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    fireEvent.click(grid);
    await screen.findByRole("table");
    expect(grid).toHaveAttribute("aria-pressed", "true");
    expect(list).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Opening game")).toBeInTheDocument();
    expect(screen.getByText("0 : 7")).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "All weeks" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View full schedule" })).not.toBeInTheDocument();

    fireEvent.click(list);
    await screen.findByText("Opening game");
    expect(list).toHaveAttribute("aria-pressed", "true");
    expect(grid).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "All weeks" })).toBeInTheDocument();
  });

  it("allows switching views when no games have been announced", async () => {
    renderSchedule(true);
    await screen.findByText(/No games match these filters/);
    fireEvent.click(screen.getByRole("button", { name: "Grid View" }));
    await screen.findByText(/No games match these filters/);
    expect(screen.getByLabelText("Week")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "List View" }));
    await screen.findByText(/No games match these filters/);
    expect(screen.getByLabelText("Week")).toBeEnabled();
  });
});
