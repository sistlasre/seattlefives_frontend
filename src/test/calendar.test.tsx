import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CalendarSubscription } from "@/components/CalendarSubscription";
import { API_URL, calendarSubscriptionURL } from "@/lib/api";
import { CondensedSchedule } from "@/components/Schedule";
import { jsonResponse } from "./fixtures";

describe("team calendar subscriptions", () => {
  it("builds absolute URLs with encoded immutable IDs and either API configuration", () => {
    expect(calendarSubscriptionURL("league/id", "team id", "https://api.example.com/api/"))
      .toBe("https://api.example.com/api/calendars/leagues/league%2Fid/teams/team%20id");
    expect(calendarSubscriptionURL("l1", "t1", "/api"))
      .toBe(`${window.location.origin}/api/calendars/leagues/l1/teams/t1`);
  });

  it("shows only the selected team's copy URL, independent of week filtering", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(
      url.endsWith("/teams") ? [{ id: "t1", name: "Evergreens" }, { id: "t2", name: "Sound" }]
        : [{ id: "g1", week: 2, starts_at: "2026-11-14T20:00:00Z", duration_minutes: 60,
          home_team_id: "t1", away_team_id: "t2", location: "Green Lake", status: "scheduled" }],
    ))));
    render(<CondensedSchedule slug="fall-coed" leagueId="league-uuid" />);
    await screen.findByRole("option", { name: "Evergreens" });
    expect(screen.queryByRole("button", { name: "Copy subscription URL" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "t1" } });
    const url = new URL(`${API_URL}/calendars/leagues/league-uuid/teams/t1`, window.location.origin).href;
    expect(screen.getByLabelText("Calendar subscription URL")).toHaveValue(url);
    fireEvent.change(screen.getByLabelText("Week"), { target: { value: "2" } });
    expect(screen.getByLabelText("Calendar subscription URL")).toHaveValue(url);
    expect(screen.queryByRole("link", { name: /calendar/i })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "t2" } });
    expect(screen.getByLabelText("Calendar subscription URL")).toHaveValue(url.replace("/teams/t1", "/teams/t2"));
    fireEvent.change(screen.getByLabelText("Team"), { target: { value: "" } });
    expect(screen.queryByLabelText("Calendar subscription URL")).not.toBeInTheDocument();
  });

  it("copies the HTTPS URL with confirmation", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const url = "https://api.example.com/api/calendars/leagues/l1/teams/t1";
    render(<CalendarSubscription url={url} teamName="Evergreens" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy subscription URL" }));
    await screen.findByText("Subscription URL copied.");
    expect(writeText).toHaveBeenCalledWith(url);
    expect(screen.getByRole("button")).toBeEnabled();
  });

  it.each(["unavailable", "denied"])("selects the URL for manual copying when clipboard is %s", async mode => {
    vi.stubGlobal("navigator", mode === "unavailable" ? {} : {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("Permission denied")) },
    });
    const url = "https://api.example.com/api/calendars/leagues/l1/teams/t1.ics";
    render(<CalendarSubscription url={url} teamName="Evergreens" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy subscription URL" }));
    await screen.findByText("Could not copy automatically. Copy the selected URL manually.");
    const input = screen.getByLabelText("Calendar subscription URL") as HTMLInputElement;
    await waitFor(() => expect(input).toHaveFocus());
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(url.length);
    expect(input).toHaveAttribute("readonly");
  });
});
