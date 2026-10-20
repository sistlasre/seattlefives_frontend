import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Home from "@/pages/Home";
import { Schedule } from "@/pages/LeaguePage";
import { safeURL } from "@/lib/api";
import { dateOnly, seattleTime } from "@/lib/format";
import { jsonResponse, league } from "./fixtures";

describe("public league experience", () => {
  it("loads real league collections and links to detail routes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(jsonResponse([league]))));
    render(<MemoryRouter><Home /></MemoryRouter>);
    const link = await screen.findByRole("link", { name: /Fall Coed/ });
    expect(link).toHaveAttribute("href", "/leagues/fall-coed");
    expect(screen.getByText("40 spots available")).toBeInTheDocument();
  });
  it("queries schedule with team/week filters and preserves zero scores", async () => {
    const game = {
      id: "g1", week: 2, starts_at: "2026-11-14T20:00:00Z", duration_minutes: 60, location: "Green Lake", field: "1",
      home_team_id: "t1", away_team_id: "t2", home_score: 0, away_score: 14, status: "final", notes: "Final whistle",
    };
    const fetcher = vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      url.endsWith("/teams") ? [{ id: "t1", name: "Evergreens", color: "#10b981" }, { id: "t2", name: "Sound", color: "#3b82f6" }] : [game],
    )));
    vi.stubGlobal("fetch", fetcher);
    render(<Schedule slug="fall-coed" />);
    await screen.findByText("0 : 14");
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "t1" } });
    fireEvent.change(screen.getByLabelText("Week"), { target: { value: "2" } });
    await waitFor(() => expect(fetcher.mock.calls.some(([url]) => url.endsWith("/games?team_id=t1&week=2"))).toBe(true));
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
