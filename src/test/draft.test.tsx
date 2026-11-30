import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import CaptainDraft from "@/pages/CaptainDraft";
import DraftBoard from "@/pages/DraftBoard";
import ModeratorDraft from "@/pages/ModeratorDraft";
import { shouldReveal, useDraft } from "@/hooks/use-draft";
import { useMultiSort } from "@/hooks/use-multi-sort";
import { useQueue } from "@/hooks/use-queue";
import { getSnakePickPosition } from "@/lib/draft-utils";
import { draftSnapshot, jsonResponse } from "./fixtures";

function renderCaptain() {
  return render(<MemoryRouter initialEntries={["/draft/captain/invite-capability"]}><Routes><Route path="/draft/captain/:inviteToken" element={<CaptainDraft />} /></Routes></MemoryRouter>);
}
describe("preserved draft experience", () => {
  it("hides undrafted names/hidden attributes, retains queues and uses a versioned atomic pick after confirmation", async () => {
    const initial = draftSnapshot();
    const picked = draftSnapshot({
      draft: { ...initial.draft, version: 9, current_pick: 2 },
      players: initial.players.map(p => p.id === "p1" ? { ...p, is_drafted: true, drafted_by: "c1", draft_round: 1, draft_pick_number: 1 } : p),
      last_event: { type: "pick", playerName: "Hidden Alice", captainName: "Captain One", captainColor: "#10b981", version: 9 },
    });
    const fetcher = vi.fn().mockImplementation((url: string) => Promise.resolve(jsonResponse(url.endsWith("/actions") ? picked : initial)));
    vi.stubGlobal("fetch", fetcher); vi.stubEnv("VITE_WS_URL", "");
    renderCaptain();
    await screen.findByRole("heading", { name: "Fall Draft" });
    expect(screen.queryByText("Hidden Alice")).not.toBeInTheDocument();
    expect(screen.queryByText("Secret-A")).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByTitle("Add to queue")[0]);
    fireEvent.click(screen.getByRole("button", { name: /Queue \(1\)/ }));
    expect(screen.getByText("Speed:")).toBeInTheDocument();
    expect(screen.queryByText("Hidden Alice")).not.toBeInTheDocument();
    expect(Object.keys(localStorage)).toEqual(["sf-queue:draft-1:c1"]);
    fireEvent.click(screen.getByRole("button", { name: "Draft" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).queryByText("Hidden Alice")).not.toBeInTheDocument();
    expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/actions"))).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Draft This Player" }));
    await waitFor(() => expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/actions"))).toHaveLength(1));
    const request = fetcher.mock.calls.find(([url]) => url.endsWith("/actions"))![1];
    expect(JSON.parse(request.body)).toEqual({ player_id: "p1", action: "pick", version: 8 });
    expect(request.headers["X-Draft-Token"]).toBe("invite-capability");
    await screen.findByRole("dialog", { name: "Pick revealed" });
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: /My Team/ }));
    await screen.findByText("Secret-A");
  });
  it("shows names in open mode but keeps hidden attributes out of available players", async () => {
    const state = draftSnapshot(); state.draft.is_blind = false;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(state)));
    renderCaptain();
    await screen.findByText("Hidden Alice");
    expect(screen.queryByText("Secret-A")).not.toBeInTheDocument();
  });
  it("disables captain picks when paused", async () => {
    const state = draftSnapshot(); state.draft.status = "paused";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(state)));
    renderCaptain(); await screen.findByText("Draft paused");
    expect(screen.queryByRole("button", { name: "Draft" })).not.toBeInTheDocument();
  });
  it("shows public team rosters instead of rounds and keeps the available view blind", async () => {
    const state = draftSnapshot({ role: "board", captain_id: null }); state.draft.include_captains_in_players = true; state.draft.current_round = 0;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(state)));
    render(<MemoryRouter initialEntries={["/draft/board/draft-1"]}><Routes><Route path="/draft/board/:draftId" element={<DraftBoard />} /></Routes></MemoryRouter>);
    await screen.findByRole("table", { name: "Public team rosters" });
    expect(screen.queryByRole("columnheader", { name: "Round" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Available/ }));
    expect(screen.queryByText("Hidden Alice")).not.toBeInTheDocument();
    expect(screen.queryByText("Private rating")).not.toBeInTheDocument();
  });
  it("shows public-style Rosters with visible attributes and live updates while preserving Board", async () => {
    let state = draftSnapshot();
    state.players[0] = { ...state.players[0], is_drafted: true, drafted_by: "c2", draft_round: 1, draft_pick_number: 2 };
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(state))));
    renderCaptain();
    fireEvent.click(await screen.findByRole("button", { name: "Rosters" }));
    const table = screen.getByRole("table", { name: "Public team rosters" });
    expect(within(table).getByRole("button", { name: "Hidden Alice" })).toBeInTheDocument();
    expect(within(table).queryByText("Hidden Bob")).not.toBeInTheDocument();
    fireEvent.click(within(table).getByRole("button", { name: "Hidden Alice" }));
    const popover = screen.getByRole("dialog");
    expect(within(popover).getByText("Speed")).toBeInTheDocument();
    expect(within(popover).queryByText("Private rating")).not.toBeInTheDocument();
    expect(within(popover).queryByText("Secret-A")).not.toBeInTheDocument();
    fireEvent.keyDown(popover, { key: "Escape" });

    state = { ...state, draft: { ...state.draft, version: 9 }, players: state.players.map(player =>
      player.id === "p2" ? { ...player, is_drafted: true, drafted_by: "c1", draft_round: 1, draft_pick_number: 1 } : player) };
    fireEvent(document, new Event("visibilitychange"));
    await within(table).findByRole("button", { name: "Hidden Bob" });
    fireEvent.click(screen.getByRole("button", { name: "Board" }));
    expect(screen.getByRole("columnheader", { name: "Round" })).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Public team rosters" })).not.toBeInTheDocument();
  });
  it("preserves multi-level numeric sorting and toggles desc/asc/off", () => {
    const { result } = renderHook(() => useMultiSort([
      { id: "a", attributes: { speed: "7", height: "2" } },
      { id: "b", attributes: { speed: "10", height: "1" } },
      { id: "c", attributes: { speed: "10", height: "3" } },
    ]));
    act(() => result.current.toggleSort("speed")); act(() => result.current.toggleSort("height"));
    expect(result.current.sorted.map(p => p.id)).toEqual(["c", "b", "a"]);
    act(() => result.current.toggleSort("speed"));
    expect(result.current.sorted.map(p => p.id)).toEqual(["a", "c", "b"]);
    act(() => result.current.toggleSort("speed"));
    expect(result.current.sorts).toEqual([{ key: "height", direction: "desc" }]);
  });
  it("orders round zero forward and snakes even rounds", () => {
    expect(getSnakePickPosition(0, 1, 4)).toBe(1);
    expect(getSnakePickPosition(1, 1, 4)).toBe(1);
    expect(getSnakePickPosition(2, 1, 4)).toBe(4);
    expect(getSnakePickPosition(2, 4, 4)).toBe(1);
  });
  it("persists and reorders queue IDs without capability tokens", () => {
    const { result, unmount } = renderHook(() => useQueue("d1", "c1"));
    act(() => result.current.addToQueue("p1")); act(() => result.current.addToQueue("p2"));
    act(() => result.current.moveInQueue("p2", "up"));
    expect(result.current.queue).toEqual(["p2", "p1"]);
    unmount();
    const again = renderHook(() => useQueue("d1", "c1"));
    expect(again.result.current.queue).toEqual(["p2", "p1"]);
    act(() => again.result.current.removeFromQueue("p2"));
    expect(JSON.parse(localStorage.getItem("sf-queue:d1:c1")!)).toEqual(["p1"]);
  });
  it("sends moderator status and undo actions with fresh versions", async () => {
    const state = draftSnapshot({ role: "moderator", captain_id: null });
    state.players[0] = { ...state.players[0], is_drafted: true, drafted_by: "c1", draft_round: 1, draft_pick_number: 1 };
    let version = state.draft.version;
    const fetcher = vi.fn().mockImplementation((_url: string, request: RequestInit) => {
      const body = request?.body ? JSON.parse(String(request.body)) : {};
      if (body.action) { version += 1; state.draft = { ...state.draft, version, status: body.action === "status" ? body.status : "active" }; }
      return Promise.resolve(jsonResponse(state));
    });
    vi.stubGlobal("fetch", fetcher);
    render(<MemoryRouter initialEntries={["/draft/moderator/mod-capability"]}><Routes><Route path="/draft/moderator/:moderatorToken" element={<ModeratorDraft />} /></Routes></MemoryRouter>);
    await screen.findByRole("button", { name: "Pause" });
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    await screen.findByRole("button", { name: "Resume" });
    fireEvent.click(screen.getByRole("button", { name: "Undo last pick" }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirm undo" }));
    await waitFor(() => expect(fetcher.mock.calls.some(([, request]) => request.body && JSON.parse(request.body).action === "undo")).toBe(true));
    const undo = fetcher.mock.calls.find(([, request]) => request.body && JSON.parse(request.body).action === "undo")![1];
    expect(JSON.parse(undo.body)).toEqual({ action: "undo", version: 9 });
    expect(undo.headers["X-Draft-Token"]).toBe("mod-capability");
  });
});
describe("snapshot synchronization", () => {
  it("does not replay initial/repeated/undo events", () => {
    const event = { type: "pick", playerName: "Alice", captainName: "Captain", captainColor: "#10b981", version: 9 };
    expect(shouldReveal(null, event)).toBe(false);
    expect(shouldReveal(9, event)).toBe(false);
    expect(shouldReveal(8, event)).toBe(true);
    expect(shouldReveal(8, { ...event, type: "undo" })).toBe(false);
  });
  it("resyncs a stale pick without retrying the mutation", async () => {
    const initial = draftSnapshot();
    const fresh = draftSnapshot({ draft: { ...initial.draft, version: 9 } });
    const fetcher = vi.fn().mockResolvedValueOnce(jsonResponse(initial))
      .mockResolvedValueOnce(jsonResponse({ error: "Stale version", code: "version_conflict" }, 409))
      .mockResolvedValueOnce(jsonResponse(fresh));
    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(() => useDraft({ role: "captain", token: "capability" }));
    await waitFor(() => expect(result.current.snapshot).not.toBeNull());
    await act(async () => { expect(await result.current.act("pick", { player_id: "p1" })).toBe(false); });
    expect(result.current.snapshot?.draft.version).toBe(9);
    expect(result.current.error).toMatch(/State refreshed/);
    expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/actions"))).toHaveLength(1);
  });
  it("stops polling when the draft unmounts and prevents board mutations", async () => {
    vi.useFakeTimers();
    try {
      const fetcher = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(draftSnapshot({ role: "board" }))));
      vi.stubGlobal("fetch", fetcher); vi.stubEnv("VITE_WS_URL", "");
      const { result, unmount } = renderHook(() => useDraft({ role: "board", id: "draft-1" }));
      await act(async () => { await Promise.resolve(); await Promise.resolve(); });
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
      const before = fetcher.mock.calls.length;
      await act(async () => { expect(await result.current.act("pick", { player_id: "p1" })).toBe(false); });
      unmount();
      await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
      expect(fetcher).toHaveBeenCalledTimes(before);
      expect(before).toBeGreaterThanOrEqual(2);
    } finally { vi.useRealTimers(); }
  });
});
