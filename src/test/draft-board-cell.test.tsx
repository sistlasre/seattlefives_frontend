import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DraftBoardCell } from "@/components/DraftBoardCell";
import { draftSnapshot } from "./fixtures";

function state() {
  const snapshot = draftSnapshot();
  snapshot.players[0] = { ...snapshot.players[0], is_drafted: true, drafted_by: "c1",
    draft_round: 2, draft_pick_number: 3 };
  snapshot.pick_slots = [
    { id: "2:1", round: 2, pick: 1, overall: 3, original_captain_id: "c2", owner_id: "c1", player_id: "p1" },
    { id: "2:2", round: 2, pick: 2, overall: 4, original_captain_id: "c1", owner_id: "c2", player_id: null },
  ];
  return snapshot;
}

describe("original-slot Board cells", () => {
  it("shows a player and actual drafter at the original slot, not a traded-to marker", () => {
    render(<DraftBoardCell snapshot={state()} captainId="c2" round={2} />);
    expect(screen.getByRole("button", { name: "Hidden Alice" })).toBeInTheDocument();
    expect(screen.getByText("Drafted by Captain One")).toHaveClass("text-muted-foreground");
    expect(screen.queryByText(/Traded to/)).not.toBeInTheDocument();
  });
  it("does not duplicate the acquired player in the actual drafter's column", () => {
    render(<DraftBoardCell snapshot={state()} captainId="c1" round={2} />);
    expect(screen.getByText("Traded to Captain Two")).toBeInTheDocument();
    expect(screen.queryByText("Hidden Alice")).not.toBeInTheDocument();
  });
  it("does not add a drafter annotation for an ordinary untraded pick", () => {
    const snapshot = state();
    snapshot.pick_slots![0].owner_id = "c2"; snapshot.players[0].drafted_by = "c2";
    render(<DraftBoardCell snapshot={snapshot} captainId="c2" round={2} />);
    expect(screen.getByRole("button", { name: "Hidden Alice" })).toBeInTheDocument();
    expect(screen.queryByText(/Drafted by|Traded to/)).not.toBeInTheDocument();
  });
  it("uses recorded slot consumption even when historical player numbering differs", () => {
    const snapshot = state(); snapshot.players[0].draft_round = 1; snapshot.players[0].draft_pick_number = 1;
    render(<DraftBoardCell snapshot={snapshot} captainId="c2" round={2} />);
    expect(screen.getByRole("button", { name: "Hidden Alice" })).toBeInTheDocument();
  });
  it("reverts to traded-to and empty placeholders after pick and trade undo", () => {
    const snapshot = state();
    const { rerender } = render(<DraftBoardCell snapshot={snapshot} captainId="c2" round={2} />);
    const undone = structuredClone(snapshot); undone.pick_slots![0].player_id = null; undone.players[0].is_drafted = false;
    rerender(<DraftBoardCell snapshot={undone} captainId="c2" round={2} />);
    expect(screen.queryByText("Hidden Alice")).not.toBeInTheDocument();
    expect(screen.getByText("Traded to Captain One")).toBeInTheDocument();
    undone.pick_slots![0].owner_id = "c2";
    rerender(<DraftBoardCell snapshot={undone} captainId="c2" round={2} />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText(/Traded to|Drafted by/)).not.toBeInTheDocument();
  });
  it.each([undefined, []])("preserves legacy Boards without explicit pick slots (%j)", pickSlots => {
    const snapshot = state(); snapshot.pick_slots = pickSlots;
    render(<DraftBoardCell snapshot={snapshot} captainId="c1" round={2} />);
    expect(screen.getByRole("button", { name: "Hidden Alice" })).toBeInTheDocument();
    expect(screen.queryByText(/Drafted by|Traded to/)).not.toBeInTheDocument();
  });
  it.each(["c1", "c2"])("bases hidden-attribute visibility on actual team ownership for %s", async captainId => {
    const snapshot = state(); snapshot.captain_id = captainId;
    render(<DraftBoardCell snapshot={snapshot} captainId="c2" round={2} />);
    fireEvent.click(screen.getByRole("button", { name: "Hidden Alice" }));
    await screen.findByText("Captain One • R2");
    if (captainId === "c1") expect(screen.getByText("Secret-A")).toBeInTheDocument();
    else expect(screen.queryByText("Secret-A")).not.toBeInTheDocument();
  });
  it("keeps all attributes visible for moderators", async () => {
    const snapshot = state(); snapshot.role = "moderator"; snapshot.captain_id = null;
    render(<DraftBoardCell snapshot={snapshot} captainId="c2" round={2} />);
    fireEvent.click(screen.getByRole("button", { name: "Hidden Alice" }));
    expect(await screen.findByText("Secret-A")).toBeInTheDocument();
  });
});
