import { useState } from "react";
import { useParams } from "react-router-dom";
import { useDraft } from "@/hooks/use-draft";
import { DraftFeedback } from "@/components/DraftFeedback";
import type { Player } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getSnakePickPosition } from "@/lib/draft-utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlayerDetailPopover } from "@/components/PlayerDetailPopover";
import { SortableHeader } from "@/components/SortableHeader";
import { useMultiSort } from "@/hooks/use-multi-sort";
import { motion, AnimatePresence } from "framer-motion";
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
        <Card className="bg-card border-border overflow-auto">
          <CardContent className="p-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Round</TableHead>
                  {captains.map(c => (
                    <TableHead key={c.id}>
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.color }} />
                        {c.name}
                      </div>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(() => {
                  const rounds = [];
                  if (draft.include_captains_in_players) {
                    rounds.push(0); // Add Round 0
                  }
                  for (let i = 1; i <= draft.total_rounds; i++) {
                    rounds.push(i);
                  }
                  return rounds;
                })().map(round => (
                  <TableRow key={round}>
                    <TableCell className="font-bold text-muted-foreground">
                      {round === 0 ? "Captains" : `R${round}`}
                    </TableCell>
                    {captains.map(c => {
                      const picks = players.filter(p => p.drafted_by === c.id && p.draft_round === round);
                      return (
                        <TableCell key={c.id}>
                          <AnimatePresence>
                            {picks.length ? picks.map(pick => (
                              <motion.div
                                key={pick.id}
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="flex items-center gap-1"
                              >
                                <Eye className="w-3 h-3 text-primary" />
                                <PlayerDetailPopover
                                  player={pick}
                                  allColumns={allColumns}
                                  hiddenColumns={hiddenColumns}
                                  captainName={c.name}
                                  captainColor={c.color}
                                >
                                  <span className="text-sm font-medium">{pick.name}</span>
                                </PlayerDetailPopover>
                              </motion.div>
                            )) : (
                              <span className="text-muted-foreground text-sm">—</span>
                            )}
                          </AnimatePresence>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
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
