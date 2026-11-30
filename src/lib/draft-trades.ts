import type { Draft, DraftSnapshot, PickSlot } from "./types";
import { getSnakePickPosition } from "./draft-utils";

export function currentCaptainId(snapshot: DraftSnapshot) {
  if (snapshot.current_captain_id !== undefined) return snapshot.current_captain_id;
  const { draft, captains } = snapshot;
  return captains.find(c => c.draft_position === getSnakePickPosition(
    draft.current_round, draft.current_pick, captains.length))?.id ?? null;
}

export function pickLabel(id: string, captainCount: number) {
  const [round, pick] = id.split(":").map(Number);
  return round === 0 ? `Captains round, Pick ${pick}` :
    `Round ${round}, Pick ${pick} (overall #${(round - 1) * captainCount + pick})`;
}

export function tradableSlot(draft: Draft, slot: PickSlot) {
  return slot.round > 0 && !slot.player_id && draft.status !== "completed" &&
    (draft.status === "setup" || slot.round > draft.current_round ||
      (slot.round === draft.current_round && slot.pick >= draft.current_pick));
}
