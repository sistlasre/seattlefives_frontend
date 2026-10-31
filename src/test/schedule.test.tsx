import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CondensedSchedule } from "@/components/Schedule";
import type { Game } from "@/lib/types";
import { jsonResponse } from "./fixtures";

const game = (overrides: Partial<Game>): Game => ({
  id: "g1", week: 1, starts_at: "2026-11-14T20:00:00Z", duration_minutes: 60,
  location: "Green Lake", field: "2", home_team_id: "t1", away_team_id: "t2",
  home_score: null, away_score: null, status: "scheduled", notes: "", ...overrides,
});

function mockSchedule(games: Game[]) {
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
    url.endsWith("/teams") ? [
      { id: "t1", name: "Evergreens" }, { id: "t2", name: "Sound" }, { id: "t3", name: "Rain" },
    ] : games,
  ))));
}

describe("weekly schedule grid", () => {
  it("links to the corresponding league's full schedule even before games are announced", async () => {
    mockSchedule([]);
    render(<CondensedSchedule slug="fall-coed" leagueId="l1" />);
    const schedule = within(screen.getByRole("region", { name: "Schedule" }));
    expect(schedule.getByRole("link", { name: "View full schedule" }))
      .toHaveAttribute("href", "/leagues/fall-coed/schedule");
    await screen.findByText(/No games match these filters/);
  });
  it("orders weeks, fields and time slots and places each game in the matching cell", async () => {
    mockSchedule([
      game({ id: "later-week", week: 2, starts_at: "2026-11-21T20:00:00Z", notes: "Week two game" }),
      game({ id: "later-slot", field: "10", starts_at: "2026-11-14T21:00:00Z", notes: "Late game" }),
      game({ id: "early-ten", field: "10", notes: "Early field ten" }),
      game({ notes: "Early field two", home_score: 0, away_score: 7, status: "final" }),
    ]);
    render(<CondensedSchedule slug="fall-coed" leagueId="l1" />);
    const table = await screen.findByRole("table");
    expect(screen.getByLabelText("Week")).toHaveValue("1");
    expect(screen.getByRole("option", { name: "Week 1 - Nov 14" })).toHaveValue("1");
    expect(screen.getByRole("option", { name: "Week 2 - Nov 21" })).toHaveValue("2");
    expect(screen.queryByRole("option", { name: "All weeks" })).not.toBeInTheDocument();
    const rows = within(table).getAllByRole("row");
    expect(within(rows[0]).getAllByRole("columnheader").map(header => header.textContent))
      .toEqual(["Time (Pacific)", "Field 2Green Lake", "Field 10Green Lake"]);
    expect(within(rows[1]).getByRole("rowheader")).toHaveTextContent(/^12:00 PM PST$/);
    expect(within(rows[2]).getByRole("rowheader")).toHaveTextContent(/^1:00 PM PST$/);
    const earlyCells = within(rows[1]).getAllByRole("cell");
    expect(within(earlyCells[0]).getByText("Early field two")).toBeInTheDocument();
    expect(within(earlyCells[0]).getByText("0 : 7")).toBeInTheDocument();
    expect(within(earlyCells[1]).getByText("Early field ten")).toBeInTheDocument();
    const lateCells = within(rows[2]).getAllByRole("cell");
    expect(within(lateCells[0]).getByText("No game")).toBeInTheDocument();
    expect(within(lateCells[1]).getByText("Late game")).toBeInTheDocument();
    expect(screen.queryByText("Week two game")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Week"), { target: { value: "2" } });
    expect(screen.getByText("Week two game")).toBeInTheDocument();
    expect(screen.queryByText("Early field two")).not.toBeInTheDocument();
  });
  it("uses the Seattle calendar date when a game's UTC date falls on the next day", async () => {
    mockSchedule([game({ starts_at: "2026-11-15T02:00:00Z" })]);
    render(<CondensedSchedule slug="fall-coed" leagueId="l1" />);
    await screen.findByRole("table");
    expect(screen.getByRole("option", { name: "Week 1 - Nov 14" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader")).toHaveTextContent(/^6:00 PM PST$/);
  });

  it("keeps locations separate and handles missing fields and coincident games", async () => {
    mockSchedule([
      game({ notes: "Green Lake game" }),
      game({ id: "other-park", location: "Magnuson", notes: "Magnuson game" }),
      game({ id: "no-field", field: "", notes: "Field unassigned" }),
      game({ id: "same-cell", starts_at: "2026-11-14T12:00:00-08:00", notes: "Same time and field" }),
    ]);
    render(<CondensedSchedule slug="fall-coed" leagueId="l1" />);
    const rows = within(await screen.findByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(2);
    const cells = within(rows[1]).getAllByRole("cell");
    expect(cells).toHaveLength(3);
    expect(screen.getByRole("columnheader", { name: "Field TBD Green Lake" })).toBeInTheDocument();
    const greenLakeCell = screen.getByText("Green Lake game").closest("td")!;
    expect(within(greenLakeCell).getByText("Same time and field")).toBeInTheDocument();
    expect(within(greenLakeCell).queryByText("Magnuson game")).not.toBeInTheDocument();
  });

  it("highlights selected-team games without hiding the schedule and retains subscriptions", async () => {
    mockSchedule([
      game({ notes: "Selected team game" }),
      game({ id: "other-team", home_team_id: "t2", away_team_id: "t3", field: "10",
        starts_at: "2026-11-14T21:00:00Z", notes: "Other game" }),
      game({ id: "next-week", week: 2, home_team_id: "t2", away_team_id: "t3" }),
    ]);
    render(<CondensedSchedule slug="fall-coed" leagueId="l1" />);
    await screen.findByRole("table");
    const selectedCell = screen.getByText("Selected team game").closest("td")!;
    const otherCell = screen.getByText("Other game").closest("td")!;
    expect(selectedCell).not.toHaveClass("bg-primary/10");
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "t1" } });
    expect(screen.getByText("Selected team game")).toBeInTheDocument();
    expect(screen.getByText("Other game")).toBeInTheDocument();
    expect(selectedCell).toHaveClass("bg-primary/10", "ring-2");
    expect(otherCell).not.toHaveClass("bg-primary/10");
    expect(within(selectedCell).getByText("Selected team's game")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Field 10 Green Lake" })).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(3);
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "t3" } });
    expect(selectedCell).not.toHaveClass("bg-primary/10");
    expect(otherCell).toHaveClass("bg-primary/10");
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "" } });
    expect(selectedCell).not.toHaveClass("bg-primary/10");
    expect(otherCell).not.toHaveClass("bg-primary/10");
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "t1" } });
    const subscription = screen.getByRole("textbox");
    const url = (subscription as HTMLInputElement).value;
    fireEvent.change(screen.getByLabelText("Week"), { target: { value: "2" } });
    expect(screen.queryByText(/No games match these filters/)).not.toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByText("Selected team's game")).not.toBeInTheDocument();
    expect(screen.getAllByRole("cell").every(cell => !cell.classList.contains("bg-primary/10"))).toBe(true);
    expect(subscription).toHaveValue(url);
  });

  it("shows the empty state only after loading an empty schedule", async () => {
    mockSchedule([]);
    render(<CondensedSchedule slug="fall-coed" leagueId="l1" />);
    expect(screen.queryByText(/No games match these filters/)).not.toBeInTheDocument();
    await screen.findByText(/No games match these filters/);
    expect(screen.getByLabelText("Week")).toBeDisabled();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows a retryable error instead of an empty grid when games fail to load", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(
      url.endsWith("/teams") ? jsonResponse([]) : jsonResponse({ message: "Schedule unavailable" }, 500),
    )));
    render(<CondensedSchedule slug="fall-coed" leagueId="l1" />);
    await screen.findByRole("button", { name: "Try again" });
    expect(screen.queryByText(/No games match these filters/)).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
