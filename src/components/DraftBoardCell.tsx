import type { DraftSnapshot } from "@/lib/types";
import { PlayerDetailPopover } from "@/components/PlayerDetailPopover";

/** The board follows original slots, not team rosters. Legacy snapshots have no slots. */
export function DraftBoardCell({ snapshot, captainId, round }: {
  snapshot: DraftSnapshot; captainId: string; round: number;
}) {
  const { draft, captains, players } = snapshot;
  const entries = snapshot.pick_slots?.length
    ? snapshot.pick_slots.filter(slot => slot.round === round && slot.original_captain_id === captainId)
      .map(slot => ({
        id: slot.id, ownerId: slot.owner_id,
        player: players.find(player => player.id === slot.player_id && player.is_drafted),
      }))
    : players.filter(player => player.is_drafted && player.drafted_by === captainId && player.draft_round === round)
      .map(player => ({ id: player.id, ownerId: player.drafted_by, player }));
  if (!entries.length) return <span className="text-muted-foreground text-sm">—</span>;
  return <>{entries.map(({ id, ownerId, player }) => {
    if (!player) return <p key={id} className="text-sm text-muted-foreground">
      {ownerId !== captainId ? `Traded to ${captains.find(c => c.id === ownerId)?.name || "Captain"}` : "—"}
    </p>;
    const drafter = captains.find(c => c.id === player.drafted_by);
    const showAll = snapshot.role === "moderator" || snapshot.role === "admin" ||
      player.drafted_by === snapshot.captain_id;
    return <div key={id} className="py-1">
      <PlayerDetailPopover player={player} allColumns={draft.attribute_columns} hiddenColumns={draft.hidden_columns}
        showAllAttributes={showAll} captainName={drafter?.name} captainColor={drafter?.color}>
        <span className="text-sm font-medium">{player.name}</span>
      </PlayerDetailPopover>
      {player.drafted_by !== captainId && <p className="text-xs text-muted-foreground mt-1">
        Drafted by {drafter?.name || "Captain"}
      </p>}
    </div>;
  })}</>;
}
