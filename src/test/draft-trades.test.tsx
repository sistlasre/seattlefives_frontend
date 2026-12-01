import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { TradeComposer, TradeHistory } from "@/components/DraftTrades";
import { currentCaptainId, pickLabel } from "@/lib/draft-trades";
import type { DraftSnapshot, DraftTrade } from "@/lib/types";
import CaptainDraft from "@/pages/CaptainDraft";
import ModeratorDraft from "@/pages/ModeratorDraft";
import DraftBoard from "@/pages/DraftBoard";
import { draftSnapshot, jsonResponse } from "./fixtures";

function state(): DraftSnapshot {
  const snapshot = draftSnapshot();
  snapshot.draft.trading_enabled = true;
  snapshot.current_captain_id = "c2";
  snapshot.pick_slots = [
    { id: "0:1", round: 0, pick: 1, overall: null, owner_id: "c1", original_captain_id: "c1", player_id: null },
    { id: "1:1", round: 1, pick: 1, overall: 1, owner_id: "c1", original_captain_id: "c1", player_id: null },
    { id: "1:2", round: 1, pick: 2, overall: 2, owner_id: "c2", original_captain_id: "c2", player_id: null },
    { id: "2:1", round: 2, pick: 1, overall: 3, owner_id: "c1", original_captain_id: "c2", player_id: null },
    { id: "2:2", round: 2, pick: 2, overall: 4, owner_id: "c2", original_captain_id: "c1", player_id: null },
    { id: "3:1", round: 3, pick: 1, overall: 5, owner_id: "c1", original_captain_id: "c1", player_id: "p1" },
  ];
  snapshot.trades = [];
  return snapshot;
}
function proposal(status: DraftTrade["status"] = "pending"): DraftTrade {
  return { id: "trade-1", from_captain_id: "c2", to_captain_id: "c1",
    give_pick_ids: ["1:2"], receive_pick_ids: ["1:1"], status,
    created_at: "2026-11-30T00:00:00Z", created_by_role: "captain" };
}
function renderPage(snapshot: DraftSnapshot, kind: "captain" | "moderator" | "board") {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(snapshot)));
  const Component = kind === "captain" ? CaptainDraft : kind === "moderator" ? ModeratorDraft : DraftBoard;
  const param = kind === "captain" ? "inviteToken" : kind === "moderator" ? "moderatorToken" : "draftId";
  return render(<MemoryRouter initialEntries={[`/draft/${kind}/token`]}><Routes>
    <Route path={`/draft/${kind}/:${param}`} element={<Component />} />
  </Routes></MemoryRouter>);
}

describe("draft trade selection", () => {
  it("does not offer trades when disabled", () => {
    const snapshot = state(); snapshot.draft.trading_enabled = false;
    render(<TradeComposer snapshot={snapshot} pending={false} act={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Propose trade" })).not.toBeInTheDocument();
    expect(screen.getByText(/trading is disabled/)).toBeInTheDocument();
  });
  it("requires balanced picks, excludes consumed/captain picks, and includes acquired picks", async () => {
    const act = vi.fn().mockResolvedValue(true);
    render(<TradeComposer snapshot={state()} pending={false} act={act} />);
    fireEvent.click(screen.getByRole("button", { name: "Propose trade" }));
    fireEvent.change(screen.getByLabelText("Trade with captain"), { target: { value: "c2" } });
    expect(screen.getByLabelText("Your captain")).toBeDisabled();
    expect(screen.getAllByRole("checkbox")).toHaveLength(4);
    expect(screen.queryByLabelText(/Captains round/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Round 3/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Round 1, Pick 1 (overall #1)"));
    expect(screen.getByRole("button", { name: "Review trade" })).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Round 1, Pick 2 (overall #2)"));
    fireEvent.click(screen.getByLabelText(/Round 2, Pick 1.*acquired in trade/));
    expect(screen.getByRole("button", { name: "Review trade" })).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Round 2, Pick 2.*acquired in trade/));
    fireEvent.click(screen.getByRole("button", { name: "Review trade" }));
    expect(act).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Confirm trade proposal" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send proposal" }));
    await waitFor(() => expect(act).toHaveBeenCalledWith("propose_trade", {
      from_captain_id: "c1", to_captain_id: "c2",
      give_pick_ids: ["1:1", "2:1"], receive_pick_ids: ["1:2", "2:2"],
    }));
  });
  it("blocks a review if polling reports ownership changed", () => {
    const snapshot = state();
    const { rerender } = render(<TradeComposer snapshot={snapshot} pending={false} act={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Propose trade" }));
    fireEvent.change(screen.getByLabelText("Trade with captain"), { target: { value: "c2" } });
    fireEvent.click(screen.getByLabelText("Round 1, Pick 1 (overall #1)"));
    fireEvent.click(screen.getByLabelText("Round 1, Pick 2 (overall #2)"));
    fireEvent.click(screen.getByRole("button", { name: "Review trade" }));
    const next = structuredClone(snapshot); next.pick_slots![1].player_id = "p2";
    rerender(<TradeComposer snapshot={next} pending={false} act={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Send proposal" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("selected picks changed");
  });
  it("lets a moderator select exactly two captains and execute a confirmed swap", async () => {
    const snapshot = state(); snapshot.role = "moderator"; snapshot.captain_id = null;
    const act = vi.fn().mockResolvedValue(true);
    render(<TradeComposer snapshot={snapshot} pending={false} act={act} />);
    fireEvent.click(screen.getByRole("button", { name: "Swap picks" }));
    fireEvent.change(screen.getByLabelText("Captain giving picks"), { target: { value: "c1" } });
    expect(within(screen.getByLabelText("Captain receiving picks")).queryByRole("option", { name: "Captain One" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Captain receiving picks"), { target: { value: "c2" } });
    fireEvent.click(screen.getByLabelText("Round 1, Pick 1 (overall #1)"));
    fireEvent.click(screen.getByLabelText("Round 1, Pick 2 (overall #2)"));
    fireEvent.click(screen.getByRole("button", { name: "Review trade" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm swap" }));
    await waitFor(() => expect(act).toHaveBeenCalledWith("swap_picks", expect.objectContaining({ from_captain_id: "c1", to_captain_id: "c2" })));
  });
  it("uses chronological numbering, independent of snake owner or captain round", () => {
    expect(pickLabel("3:4", 8)).toBe("Round 3, Pick 4 (overall #20)");
    expect(pickLabel("1:2", 8)).toBe("Round 1, Pick 2 (overall #2)");
  });
});

describe("proposal history and responses", () => {
  it.each(["accept_trade", "reject_trade"] as const)("confirms %s only for the receiving captain", async action => {
    const snapshot = state(); snapshot.trades = [proposal()];
    const act = vi.fn().mockResolvedValue(true);
    render(<TradeHistory snapshot={snapshot} pending={false} act={act} />);
    fireEvent.click(screen.getByRole("button", { name: action === "accept_trade" ? "Accept trade" : "Reject trade" }));
    expect(act).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: action === "accept_trade" ? "Confirm acceptance" : "Confirm rejection" }));
    await waitFor(() => expect(act).toHaveBeenCalledWith(action, { trade_id: "trade-1" }));
  });
  it("shows every status and other captains' trades without response controls", () => {
    const snapshot = state(); snapshot.captain_id = "c3";
    snapshot.trades = (["pending", "accepted", "rejected", "cancelled", "undone"] as const).map(status => ({ ...proposal(status), id: status }));
    render(<TradeHistory snapshot={snapshot} pending={false} act={vi.fn()} />);
    for (const status of ["pending", "accepted", "rejected", "cancelled", "undone"]) expect(screen.getByText(status)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept trade" })).not.toBeInTheDocument();
  });
  it("allows rejection but not acceptance when trading is disabled", () => {
    const snapshot = state(); snapshot.draft.trading_enabled = false; snapshot.trades = [proposal()];
    render(<TradeHistory snapshot={snapshot} pending={false} act={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Accept trade" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reject trade" })).toBeEnabled();
  });
  it("shows an incoming notice outside Trades and links to the proposal", async () => {
    const snapshot = state(); snapshot.trades = [proposal()];
    renderPage(snapshot, "captain");
    fireEvent.click(await screen.findByRole("button", { name: "Review incoming trades" }));
    expect(screen.getByRole("button", { name: "Accept trade" })).toBeInTheDocument();
    expect(screen.getByText(/1 pending trade proposal/)).toBeInTheDocument();
  });
});

describe("traded turn integration", () => {
  it("uses server ownership rather than snake position for captain picks", async () => {
    const snapshot = state(); snapshot.captain_id = "c2";
    renderPage(snapshot, "captain");
    await screen.findByText(/It's your turn/);
    expect(screen.getAllByRole("button", { name: "Draft" })).toHaveLength(2);
    expect(currentCaptainId(snapshot)).toBe("c2");
  });
  it("does not let the original captain pick a traded turn", async () => {
    renderPage(state(), "captain");
    await screen.findByText(/Waiting —/);
    expect(screen.queryByRole("button", { name: "Draft" })).not.toBeInTheDocument();
  });
  it.each(["moderator", "board"] as const)("shows traded captain on the %s page", async kind => {
    const snapshot = state(); snapshot.role = kind; snapshot.captain_id = null;
    renderPage(snapshot, kind);
    if (kind === "moderator") await screen.findByText("Captain Two is on the clock");
    else expect((await screen.findAllByText("Captain Two")).length).toBeGreaterThan(0);
  });
});

describe("proposal attribution and cancellation", () => {
  it.each(["captain", "moderator", "admin"] as const)("identifies the proposing captain for %s viewers", role => {
    const snapshot = state(); snapshot.role = role; snapshot.trades = [proposal()];
    render(<TradeHistory snapshot={snapshot} pending={false} act={vi.fn()} />);
    expect(screen.getByText(/Proposed by Captain Two/)).toBeInTheDocument();
  });
  it("lets the proposing captain confirm cancellation and retains the cancelled entry", async () => {
    const snapshot = state(); snapshot.captain_id = "c2"; snapshot.trades = [proposal()];
    const act = vi.fn().mockResolvedValue(true);
    const { rerender } = render(<TradeHistory snapshot={snapshot} pending={false} act={act} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel proposal" }));
    expect(screen.getByRole("dialog", { name: "Cancel this proposal?" })).toBeInTheDocument();
    expect(act).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep proposal" }));
    expect(act).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel proposal" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));
    await waitFor(() => expect(act).toHaveBeenCalledExactlyOnceWith("cancel_trade", { trade_id: "trade-1" }));
    const next = structuredClone(snapshot); next.trades![0].status = "cancelled";
    rerender(<TradeHistory snapshot={next} pending={false} act={act} />);
    expect(screen.getByText("cancelled")).toBeInTheDocument();
    expect(screen.getByText(/Proposed by Captain Two/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel proposal" })).not.toBeInTheDocument();
  });
  it.each(["recipient", "other", "moderator", "admin"] as const)("does not offer cancellation to the %s", viewer => {
    const snapshot = state(); snapshot.trades = [proposal()];
    if (viewer === "moderator" || viewer === "admin") { snapshot.role = viewer; snapshot.captain_id = null; }
    else snapshot.captain_id = viewer === "recipient" ? "c1" : "c3";
    render(<TradeHistory snapshot={snapshot} pending={false} act={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Cancel proposal" })).not.toBeInTheDocument();
  });
  it.each(["accepted", "rejected", "cancelled", "undone"] as const)("does not offer cancellation for %s proposals", status => {
    const snapshot = state(); snapshot.captain_id = "c2"; snapshot.trades = [proposal(status)];
    render(<TradeHistory snapshot={snapshot} pending={false} act={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Cancel proposal" })).not.toBeInTheDocument();
  });
  it("allows withdrawing a pending proposal while trading is disabled", () => {
    const snapshot = state(); snapshot.captain_id = "c2"; snapshot.trades = [proposal()]; snapshot.draft.trading_enabled = false;
    render(<TradeHistory snapshot={snapshot} pending={false} act={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Cancel proposal" })).toBeEnabled();
  });
  it("blocks cancellation if polling shows a response while confirmation is open", () => {
    const snapshot = state(); snapshot.captain_id = "c2"; snapshot.trades = [proposal()];
    const act = vi.fn();
    const { rerender } = render(<TradeHistory snapshot={snapshot} pending={false} act={act} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel proposal" }));
    const next = structuredClone(snapshot); next.trades![0].status = "accepted";
    rerender(<TradeHistory snapshot={next} pending={false} act={act} />);
    expect(screen.getByRole("button", { name: "Confirm cancellation" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("no longer pending");
    expect(act).not.toHaveBeenCalled();
  });
  it.each(["accepted", "rejected"] as const)("shows %s without redundant receiving-captain wording", status => {
    const snapshot = state(); snapshot.trades = [{ ...proposal(status), reason: status === "rejected" ? "Declined by the receiving captain." : undefined }];
    render(<TradeHistory snapshot={snapshot} pending={false} act={vi.fn()} />);
    expect(screen.getByText(status)).toBeInTheDocument();
    expect(screen.queryByText(/by the receiving captain/)).not.toBeInTheDocument();
  });
  it("keeps meaningful automatic rejection reasons and distinguishes manager swaps", () => {
    const snapshot = state(); snapshot.trades = [{ ...proposal("rejected"), created_by_role: "moderator",
      reason: "A selected pick was used, changed owner, or removed." }];
    render(<TradeHistory snapshot={snapshot} pending={false} act={vi.fn()} />);
    expect(screen.getByText(/moderator swap/)).toBeInTheDocument();
    expect(screen.getByText(/A selected pick was used/)).toBeInTheDocument();
    expect(screen.queryByText(/Proposed by/)).not.toBeInTheDocument();
  });
});

describe("refined trading UX", () => {
  it("keeps the public Board free of trade markers and shows players on their selecting teams", async () => {
    const snapshot = state(); snapshot.role = "board"; snapshot.captain_id = null;
    snapshot.players[0] = { ...snapshot.players[0], is_drafted: true, drafted_by: "c2", draft_round: 2, draft_pick_number: 4 };
    renderPage(snapshot, "board");
    const table = await screen.findByRole("table", { name: "Public team rosters" });
    const playerRow = within(table).getByText("Hidden Alice").closest("tr")!;
    const cells = within(playerRow).getAllByRole("cell");
    expect(cells[0]).toHaveTextContent(/^—$/);
    expect(cells[1]).toHaveTextContent("Hidden Alice");
    expect(within(table).queryByText(/Traded to|overall #|acquired in trade/)).not.toBeInTheDocument();
  });
  it.each(["captain", "moderator", "admin"] as const)("preserves the unchanged side when a %s changes captains", async role => {
    const snapshot = state(); snapshot.role = role;
    snapshot.captains.push({ id: "c3", name: "Captain Three", draft_id: "draft-1", draft_position: 3, color: "#ff0000" });
    snapshot.pick_slots!.push({ id: "1:3", round: 1, pick: 3, overall: 3, original_captain_id: "c3", owner_id: "c3", player_id: null });
    if (role !== "captain") snapshot.captain_id = null;
    const act = vi.fn().mockResolvedValue(true);
    render(<TradeComposer snapshot={snapshot} pending={false} act={act} />);
    fireEvent.click(screen.getByRole("button", { name: role === "captain" ? "Propose trade" : "Swap picks" }));
    if (role !== "captain") fireEvent.change(screen.getByLabelText("Captain giving picks"), { target: { value: "c1" } });
    fireEvent.click(screen.getByLabelText("Round 1, Pick 1 (overall #1)"));
    const opponentLabel = role === "captain" ? "Trade with captain" : "Captain receiving picks";
    fireEvent.change(screen.getByLabelText(opponentLabel), { target: { value: "c2" } });
    expect(screen.getByLabelText("Round 1, Pick 1 (overall #1)")).toBeChecked();
    fireEvent.click(screen.getByLabelText("Round 1, Pick 2 (overall #2)"));
    fireEvent.change(screen.getByLabelText(opponentLabel), { target: { value: "c3" } });
    expect(screen.getByLabelText("Round 1, Pick 1 (overall #1)")).toBeChecked();
    expect(screen.getByLabelText("Round 1, Pick 3 (overall #3)")).not.toBeChecked();
    fireEvent.click(screen.getByLabelText("Round 1, Pick 3 (overall #3)"));
    if (role !== "captain") {
      fireEvent.change(screen.getByLabelText("Captain giving picks"), { target: { value: "c2" } });
      expect(screen.getByLabelText("Round 1, Pick 3 (overall #3)")).toBeChecked();
      expect(screen.getByLabelText("Round 1, Pick 2 (overall #2)")).not.toBeChecked();
      fireEvent.click(screen.getByLabelText("Round 1, Pick 2 (overall #2)"));
    }
    fireEvent.click(screen.getByRole("button", { name: "Review trade" }));
    fireEvent.click(screen.getByRole("button", { name: role === "captain" ? "Send proposal" : "Confirm swap" }));
    await waitFor(() => expect(act).toHaveBeenCalledWith(role === "captain" ? "propose_trade" : "swap_picks", {
      from_captain_id: role === "captain" ? "c1" : "c2", to_captain_id: "c3",
      give_pick_ids: [role === "captain" ? "1:1" : "1:2"], receive_pick_ids: ["1:3"],
    }));
  });
  it.each(["moderator", "admin"] as const)("lets a %s approve a proposal after confirmation", async role => {
    const snapshot = state(); snapshot.role = role; snapshot.captain_id = null; snapshot.trades = [proposal()];
    const act = vi.fn().mockResolvedValue(true);
    render(<TradeHistory snapshot={snapshot} pending={false} act={act} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve trade" }));
    expect(act).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Reject trade" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));
    await waitFor(() => expect(act).toHaveBeenCalledWith("accept_trade", { trade_id: "trade-1" }));
  });
  it("disables moderator approval when trading closes or the proposal changes", () => {
    const snapshot = state(); snapshot.role = "moderator"; snapshot.captain_id = null; snapshot.trades = [proposal()];
    const { rerender } = render(<TradeHistory snapshot={snapshot} pending={false} act={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Approve trade" }));
    const next = structuredClone(snapshot); next.trades![0].status = "rejected";
    rerender(<TradeHistory snapshot={next} pending={false} act={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Confirm approval" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    next.trades![0].status = "pending"; next.draft.trading_enabled = false;
    rerender(<TradeHistory snapshot={next} pending={false} act={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Approve trade" })).toBeDisabled();
  });
  it.each(["captain", "moderator"] as const)("shows quiet unmade picks and traded-to markers on the %s Board", async role => {
    const snapshot = state(); snapshot.role = role;
    if (role === "moderator") snapshot.captain_id = null;
    snapshot.players[0] = { ...snapshot.players[0], is_drafted: true, drafted_by: "c2", draft_round: 2, draft_pick_number: 4 };
    snapshot.pick_slots!.find(s => s.id === "2:2")!.player_id = "p1";
    snapshot.pick_slots!.find(s => s.id === "3:1")!.player_id = null;
    renderPage(snapshot, role);
    fireEvent.click(await screen.findByRole("button", { name: role === "captain" ? "Board" : "Draft board" }));
    const table = screen.getByRole("table");
    const rows = within(table).getAllByRole("row");
    const firstRound = within(rows[1]).getAllByRole("cell");
    expect(firstRound[1]).toHaveTextContent(/^—$/);
    expect(firstRound[2]).toHaveTextContent(/^—$/);
    const secondRound = within(rows[2]).getAllByRole("cell");
    expect(within(secondRound[1]).getByText("Hidden Alice")).toBeInTheDocument();
    expect(within(secondRound[1]).getByText("Drafted by Captain Two")).toHaveClass("text-muted-foreground");
    expect(within(secondRound[1]).queryByText(/Traded to/)).not.toBeInTheDocument();
    expect(secondRound[2]).toHaveTextContent(/^Traded to Captain One$/);
    expect(within(secondRound[2]).queryByText("Hidden Alice")).not.toBeInTheDocument();
    expect(within(table).queryByText(/overall #|acquired in trade/)).not.toBeInTheDocument();
  });
});
