import { useState } from "react";
import { useParams } from "react-router-dom";
import { useDraft } from "@/hooks/use-draft";
import { DraftFeedback } from "@/components/DraftFeedback";
import type { Player } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getSnakePickPosition } from "@/lib/draft-utils";
import { playerGender } from "@/lib/draft-gender";
import { genderLabels, type Gender } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlayerDetailPopover } from "@/components/PlayerDetailPopover";
import { SortableHeader } from "@/components/SortableHeader";
import { useMultiSort } from "@/hooks/use-multi-sort";
import { motion } from "framer-motion";
import { Eye, EyeOff, X } from "lucide-react";
import { DraftPickReveal } from "@/components/DraftPickReveal";

const DraftBoard = () => {
  const { draftId } = useParams<{ draftId: string }>();
  const { snapshot, error, connection, reveal: revealData, closeReveal } = useDraft({ role: "board", id: draftId || "" });
  const [activeTab, setActiveTab] = useState<'board' | 'available'>('board');
  if (!snapshot) return <DraftFeedback error={error} connection={connection} />;
  const { draft, captains, players } = snapshot;

  const currentDrafter = captains.find(c => c.draft_position === getSnakePickPosition(draft.current_round, draft.current_pick, captains.length));
  const allColumns = draft.attribute_columns || [];
  const hiddenColumns = draft.hidden_columns || [];
  const visibleColumns = allColumns.filter(col => !hiddenColumns.includes(col));
  const availablePlayers = players.filter(p => !p.is_drafted);
  const coed = draft.coed ?? allColumns.some(col => col.trim().toLowerCase() === 'gender');

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-7xl mx-auto">
      <DraftFeedback error={error} connection={connection} compact />
      {revealData && (
        <DraftPickReveal
          open={!!revealData}
          playerName={revealData.playerName}
          captainName={revealData.captainName}
          captainColor={revealData.captainColor}
          onClose={closeReveal}
        />
      )}
      <div className="text-center mb-8">
        <h1 className="text-3xl md:text-5xl font-bold mb-2" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
          {draft.name}
        </h1>
        {draft.status === 'active' && currentDrafter && (
          <motion.p
            key={`${draft.current_round}-${draft.current_pick}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-lg text-muted-foreground"
          >
            {draft.current_round === 0 ? 'Round 0' : `Round ${draft.current_round}`} •{' '}
            <span className="font-bold text-foreground" style={{ color: currentDrafter.color }}>
              {currentDrafter.name}
            </span>{' '}
            is on the clock
          </motion.p>
        )}
        {draft.status === 'paused' && <p className="text-lg text-muted-foreground">Draft paused</p>}
        {draft.status === 'completed' && <p className="text-lg text-accent">Draft Complete!</p>}
        {draft.status === 'setup' && <p className="text-lg text-muted-foreground">Waiting to start...</p>}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4 justify-center">
        <Button variant={activeTab === 'board' ? 'default' : 'secondary'} size="sm" onClick={() => setActiveTab('board')}>
          <Eye className="w-4 h-4 mr-1" /> Board
        </Button>
        <Button variant={activeTab === 'available' ? 'default' : 'secondary'} size="sm" onClick={() => setActiveTab('available')}>
          <EyeOff className="w-4 h-4 mr-1" /> Available ({availablePlayers.length})
        </Button>
      </div>

      {activeTab === 'board' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...captains].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })).map(c => {
            const team = players.filter(p => p.is_drafted && p.drafted_by === c.id)
              .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
            const names = (members: Player[]) => <ul className="space-y-2 mt-3">{members.map(player => <li key={player.id}>
              <PlayerDetailPopover player={player} allColumns={allColumns} hiddenColumns={hiddenColumns} captainName={c.name} captainColor={c.color}>
                <span className="text-sm font-medium">{player.name}</span>
              </PlayerDetailPopover>
            </li>)}</ul>;
            return <section aria-label={`${c.name} roster`} key={c.id}>
              <Card className="bg-card border-border h-full" style={{ borderTop: `4px solid ${c.color}` }}>
                <CardContent className="p-5">
                  <h2 className="text-xl font-bold">{c.name}</h2>
                  <p className="text-sm text-muted-foreground mt-1">{team.length} players</p>
                  {coed ? (['man', 'woman', 'non-binary', 'undisclosed'] as Gender[]).map(gender => {
                    const members = team.filter(p => playerGender(p) === gender);
                    if (!members.length && gender !== 'man' && gender !== 'woman') return null;
                    return <div className="mt-5" key={gender}>
                      <h3 className="font-semibold">{genderLabels[gender]} ({members.length})</h3>
                      {names(members)}
                    </div>;
                  }) : names(team)}
                  {!team.length && <p className="text-sm text-muted-foreground mt-3">No players drafted yet.</p>}
                </CardContent>
              </Card>
            </section>;
          })}
        </div>
      )}

      {activeTab === 'available' && (
        <AvailablePlayersPublicView players={availablePlayers} attributeColumns={visibleColumns} isBlind={draft.is_blind} />
      )}
    </div>
  );
};

function AvailablePlayersPublicView({ players, attributeColumns, isBlind }: { players: Player[]; attributeColumns: string[]; isBlind: boolean }) {
  const { sorted, sorts, toggleSort, clearSorts } = useMultiSort(players);

  return (
    <div className="space-y-3">
      {sorts.length > 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>Sorting by:</span>
          {sorts.map(s => (
            <span key={s.key} className="px-2 py-0.5 rounded bg-secondary text-foreground text-xs">
              {s.key} {s.direction === 'asc' ? '↑' : '↓'}
            </span>
          ))}
          <button aria-label="Clear sorting" onClick={clearSorts} className="text-muted-foreground hover:text-foreground">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
      <div className="overflow-auto rounded border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              {!isBlind && <TableHead>Name</TableHead>}
              {attributeColumns.map(col => (
                <TableHead key={col}>
                  <SortableHeader label={col} sortKey={col} sorts={sorts} onToggle={toggleSort} />
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map(player => (
              <TableRow key={player.id}>
                {!isBlind && <TableCell className="font-medium">{player.name}</TableCell>}
                {attributeColumns.map(col => (
                  <TableCell key={col}>{(player.attributes as Record<string, any>)[col] ?? '—'}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {sorted.length === 0 && (
        <p className="text-muted-foreground text-center py-8">No players available</p>
      )}
    </div>
  );
}

export default DraftBoard;
