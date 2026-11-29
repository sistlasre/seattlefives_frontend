import { useState } from "react";
import { useParams } from "react-router-dom";
import { useDraft } from "@/hooks/use-draft";
import { useQueue } from "@/hooks/use-queue";
import { DraftFeedback } from "@/components/DraftFeedback";
import { DraftRestrictions } from "@/components/DraftRestrictions";
import { pickRestriction, playerGender } from "@/lib/draft-gender";
import { genderLabels, type Gender, type Player } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { getSnakePickPosition } from "@/lib/draft-utils";
import { useMultiSort } from "@/hooks/use-multi-sort";
import { SortableHeader } from "@/components/SortableHeader";
import { PlayerDetailPopover } from "@/components/PlayerDetailPopover";
import { motion, AnimatePresence } from "framer-motion";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Eye, EyeOff, Clock, Users, X, Star, Trash2 } from "lucide-react";
import { DraftPickReveal } from "@/components/DraftPickReveal";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const CaptainDraft = () => {
  const { inviteToken } = useParams<{ inviteToken: string }>();
  const { toast } = useToast();

  const { snapshot, error, pending, connection, reveal: revealData, closeReveal, act } = useDraft({ role: "captain", token: inviteToken || "" });
  const draft = snapshot?.draft;
  const captain = snapshot?.captains.find(c => c.id === snapshot.captain_id);
  const captains = snapshot?.captains || [];
  const players = snapshot?.players || [];
  const [confirmPick, setConfirmPick] = useState<Player | null>(null);
  const [activeTab, setActiveTab] = useState<'available' | 'team' | 'board' | 'queue'>('available');
  const [availableGender, setAvailableGender] = useState<Gender | ''>('');
  const [queueGender, setQueueGender] = useState<Gender | ''>('');
  const { queue, addToQueue, removeFromQueue, moveInQueue, storageWarning, loading: queueLoading } = useQueue(draft?.id, captain?.id, inviteToken);

  const isMyTurn = draft && captain && draft.status === 'active' &&
    getSnakePickPosition(draft.current_round, draft.current_pick, captains.length) === captain.draft_position;

  const restrictionFor = (player: Player) => draft && captain ? pickRestriction(draft, players, captain.id, player) : null;
  const currentSelection = players.find(p => p.id === confirmPick?.id);
  const confirmationRestriction = currentSelection ? restrictionFor(currentSelection) : null;
  const handlePick = async (player: Player) => { if (isMyTurn && !pending && !restrictionFor(player)) setConfirmPick(player); };

  const confirmPickPlayer = async () => {
    if (!confirmPick || !draft || !captain || !isMyTurn || pending || confirmationRestriction || !players.some(p => p.id === confirmPick.id && !p.is_drafted)) return;
    const success = await act("pick", { player_id: confirmPick.id });
    if (success) {
      setConfirmPick(null);
      toast({ title: "Pick confirmed" });
    }
  };

  if (!snapshot) return <DraftFeedback error={error} connection={connection} />;
  if (!captain || !draft) return <DraftFeedback error="This invitation does not provide captain access." connection={connection} />;

  const myPlayers = players.filter(p => p.drafted_by === captain.id);
  const availablePlayers = players.filter(p => !p.is_drafted);
  const currentDrafter = captains.find(c => c.draft_position === getSnakePickPosition(draft.current_round, draft.current_pick, captains.length));
  const allColumns = draft.attribute_columns || [];
  const hiddenColumns = draft.hidden_columns || [];
  const visibleColumns = allColumns.filter(col => !hiddenColumns.includes(col));

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-6xl mx-auto">
      <DraftFeedback error={error || storageWarning} connection={connection} compact />
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            {draft.name}
          </h1>
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: captain.color }} />
            {captain.name} • Position #{captain.draft_position}
          </p>
        </div>
        <div className="text-right">
          {draft.status === 'setup' && <span className="px-3 py-1 rounded-full bg-secondary text-muted-foreground text-sm">Waiting to start</span>}
          {draft.status === 'paused' && <span className="px-3 py-1 rounded-full bg-secondary text-amber-200 text-sm">Draft paused</span>}
          {draft.status === 'completed' && <span className="px-3 py-1 rounded-full bg-accent/20 text-accent text-sm">Draft Complete</span>}
        </div>
      </div>

      {/* Turn indicator */}
      {draft.status === 'active' && (
        <AnimatePresence>
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`mb-6 p-4 rounded-lg border ${isMyTurn ? 'border-primary bg-primary/10' : 'border-border bg-secondary'}`}
              >
                {isMyTurn ? (
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-primary rounded-full animate-pulse" />
                    <p className="text-lg font-bold text-primary">
                      It's your turn! {draft.current_round === 0 ? 'Round 0 - Pick yourself!' : `Round ${draft.current_round}, Pick ${draft.current_pick}`}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-muted-foreground" />
                    <p className="text-muted-foreground">
                      Waiting — <span className="font-semibold text-foreground">{currentDrafter?.name}</span> is picking ({draft.current_round === 0 ? 'R0' : `R${draft.current_round}`}, P{draft.current_pick})
                    </p>
                  </div>
                )}
              </motion.div>
        </AnimatePresence>
      )}

      {/* Tabs */}
      <DraftRestrictions draft={draft} players={players} captainId={captain.id}/>
      {queueLoading && <p className="text-sm text-muted-foreground">Loading saved queue…</p>}
      <div className="flex gap-2 mb-4 flex-wrap">
        {(['available', 'team', 'queue', 'board'] as const).map(tab => {
          const queuedAvailable = queue.filter(id => availablePlayers.some(p => p.id === id));
          return (
            <Button key={tab} variant={activeTab === tab ? 'default' : 'secondary'} size="sm" onClick={() => setActiveTab(tab)}>
              {tab === 'available' && <><EyeOff className="w-4 h-4 mr-1" /> Available ({availablePlayers.length})</>}
              {tab === 'team' && <><Users className="w-4 h-4 mr-1" /> My Team ({myPlayers.length})</>}
              {tab === 'queue' && <><Star className="w-4 h-4 mr-1" /> Queue ({queuedAvailable.length})</>}
              {tab === 'board' && <><Eye className="w-4 h-4 mr-1" /> Board</>}
              {tab === 'available' && !draft.is_blind && <span className="ml-1 text-xs opacity-60">(open)</span>}
            </Button>
          );
        })}
      </div>

      {/* Available Players - only visible (non-hidden) columns */}
      {activeTab === 'available' && (
        <AvailablePlayersView
          players={availablePlayers}
          coed={!!draft.coed}
          gender={availableGender}
          onGenderChange={setAvailableGender}
          attributeColumns={visibleColumns}
          isMyTurn={!!isMyTurn && !pending}
          onPick={handlePick}
          queue={queue}
          onAddToQueue={addToQueue}
          onRemoveFromQueue={removeFromQueue}
          isBlind={draft.is_blind}
          restrictionFor={restrictionFor}
          queueLoading={queueLoading}
        />
      )}

      {/* Queue */}
      {activeTab === 'queue' && (
        <div className="space-y-3">
          {draft.coed && <label className="block text-sm font-medium">Filter queue by gender
            <select className="form-control mt-2" value={queueGender} onChange={event => setQueueGender(event.target.value as Gender | '')}>
              <option value="">All genders</option>
              {(Object.keys(genderLabels) as Gender[]).map(gender => <option key={gender} value={gender}>{genderLabels[gender]}</option>)}
            </select>
          </label>}
          {(() => {
            const queuedPlayers = queue
              .map(id => availablePlayers.find(p => p.id === id))
              .filter(Boolean) as Player[];
            const filteredPlayers = queuedPlayers.filter(player => !draft.coed || !queueGender || playerGender(player) === queueGender);
            if (queuedPlayers.length === 0) {
              return <p className="text-muted-foreground text-center py-8">No players in your queue. Add players from the Available tab.</p>;
            }
            if (!filteredPlayers.length) return <p className="text-muted-foreground text-center py-8">No queued players match this gender.</p>;
            return (
              <div className="space-y-2">
                {filteredPlayers.map((player, idx) => (
                  <Card key={player.id} className="bg-card border-border">
                    <CardContent className="p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <span className="text-sm font-bold text-muted-foreground w-6 text-center">{queuedPlayers.indexOf(player) + 1}</span>
                        <div className="flex-1 min-w-0">
                          {!draft.is_blind && (
                            <p className="font-bold text-sm mb-1">{player.name}</p>
                          )}
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            {visibleColumns.map(col => (
                              <span key={col}>
                                <span className="text-muted-foreground">{col}: </span>
                                <span className="font-medium">{(player.attributes as Record<string, any>)[col] ?? '—'}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button aria-label="Move player up in queue" variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={queueLoading || idx === 0} onClick={() => moveInQueue(player.id, 'up', filteredPlayers.map(p => p.id))}>↑</Button>
                        <Button aria-label="Move player down in queue" variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={queueLoading || idx === filteredPlayers.length - 1} onClick={() => moveInQueue(player.id, 'down', filteredPlayers.map(p => p.id))}>↓</Button>
                        {isMyTurn && (
                          <Button disabled={pending || !!restrictionFor(player)} size="sm" className="h-7 bg-primary text-primary-foreground" onClick={() => handlePick(player)}>Draft</Button>
                        )}
                        <Button aria-label="Remove player from queue" disabled={queueLoading} variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive" onClick={() => removeFromQueue(player.id)}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                      {restrictionFor(player) && <p className="text-sm text-amber-200">{restrictionFor(player)}</p>}
                    </CardContent>
                  </Card>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* My Team - ALL attributes visible */}
      {activeTab === 'team' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {myPlayers.map(player => (
            <motion.div key={player.id} layout>
              <Card className="bg-card border-border" style={{ borderColor: captain.color + '40' }}>
                <CardContent className="p-4">
                  <div className="mb-3 p-2 rounded bg-primary/10 text-center">
                    <span className="font-bold">{player.name}</span>
                  </div>

                  <div className="space-y-1">
                    {/* Show ALL columns for captain's own team */}
                    {allColumns.map(col => (
                      <div key={col} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          {col}
                          {hiddenColumns.includes(col) && (
                            <span className="ml-1 text-xs text-primary">(hidden)</span>
                          )}
                        </span>
                        <span className="font-medium">{(player.attributes as Record<string, any>)[col] ?? '—'}</span>
                      </div>
                    ))}
                  </div>
                  {(() => {
                    const isCaptainRound = draft.include_captains_in_players && player.draft_round === 0;
                    const captainsCount = captains?.length || 0;
                    const overallPickNumber = draft.include_captains_in_players ? (player.draft_pick_number ?? 0) - captainsCount : player.draft_pick_number;
                    const pickNumInRound = ((overallPickNumber - 1) % captainsCount) + 1;
                    return (
                      <p className="text-xs text-muted-foreground mt-2">
                        {isCaptainRound ? (
                            "Captain"
                        ) : (
                          <>
                            Round {player.draft_round}, Pick #{pickNumInRound} (#{overallPickNumber} overall)
                          </>
                        )}
                      </p>
                    );
                  })()}
                </CardContent>
              </Card>
            </motion.div>
          ))}
          {myPlayers.length === 0 && (
            <p className="text-muted-foreground col-span-full text-center py-8">No players drafted yet</p>
          )}
        </div>
      )}

      {/* Draft Board - clickable players show non-hidden attrs */}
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
                        {c.name} {c.id === captain.id && '(You)'}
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
                      const isOwnPick = c.id === captain.id;
                      return (
                        <TableCell key={c.id}>
                          {picks.length ? picks.map(pick => (
                            <div key={pick.id} className="py-1">
                            <PlayerDetailPopover
                              player={pick}
                              allColumns={allColumns}
                              hiddenColumns={hiddenColumns}
                              showAllAttributes={!!isOwnPick}
                              captainName={c.name}
                              captainColor={c.color}
                            >
                              <span className="text-sm font-medium">{pick.name}</span>
                            </PlayerDetailPopover>
                            </div>
                          )) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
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

      {/* Confirm Pick Dialog */}
      <AlertDialog open={!!confirmPick} onOpenChange={() => setConfirmPick(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Your Pick</AlertDialogTitle>
            <AlertDialogDescription asChild><div>
              {!draft.is_blind && confirmPick && (
                <p className="font-bold text-foreground mb-2">{confirmPick.name}</p>
              )}
              {draft.is_blind ? "You're about to draft a player with these attributes:" : "You're about to draft this player:"}
              <div className="mt-3 space-y-1">
                {confirmPick && visibleColumns.map(col => (
                  <div key={col} className="flex justify-between">
                    <span>{col}:</span>
                    <span className="font-medium">{(confirmPick.attributes as Record<string, any>)[col] ?? '—'}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-primary font-semibold">This action cannot be undone by you.</p>
              {confirmationRestriction && <p role="alert" className="text-amber-200">{confirmationRestriction}</p>}
            </div></AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={pending || !isMyTurn || !!confirmationRestriction || !players.some(p => p.id === confirmPick?.id && !p.is_drafted)} onClick={(event) => { event.preventDefault(); void confirmPickPlayer(); }}>Draft This Player</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Draft Pick Reveal */}
      {revealData && (
        <DraftPickReveal
          open={!!revealData}
          playerName={revealData.playerName}
          captainName={revealData.captainName}
          captainColor={revealData.captainColor}
          onClose={closeReveal}
        />
      )}
    </div>
  );
};

function AvailablePlayersView({
  players, coed, gender, onGenderChange, attributeColumns, isMyTurn, onPick, queue, onAddToQueue, onRemoveFromQueue, isBlind, restrictionFor, queueLoading,
}: {
  players: Player[];
  coed: boolean;
  gender: Gender | '';
  onGenderChange: (gender: Gender | '') => void;
  attributeColumns: string[];
  isMyTurn: boolean;
  onPick: (p: Player) => void;
  queue: string[];
  onAddToQueue: (id: string) => void;
  onRemoveFromQueue: (id: string) => void;
  isBlind: boolean;
  restrictionFor: (player: Player) => string | null;
  queueLoading: boolean;
}) {
  const queuePositions = new Map(queue.map((id, index) => [id, index]));
  const filteredPlayers = players.filter(player => !coed || !gender || playerGender(player) === gender);
  const { sorted, sorts, toggleSort, clearSorts } = useMultiSort(filteredPlayers, [], (a, b) =>
    (queuePositions.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (queuePositions.get(b.id) ?? Number.MAX_SAFE_INTEGER));

  return (
    <div className="space-y-3">
      {coed && <label className="block text-sm font-medium">Filter available players by gender
        <select className="form-control mt-2" value={gender} onChange={event => onGenderChange(event.target.value as Gender | '')}>
          <option value="">All genders</option>
          {(Object.keys(genderLabels) as Gender[]).map(gender => <option key={gender} value={gender}>{genderLabels[gender]}</option>)}
        </select>
      </label>}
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
              <TableHead className="w-10" />
              {!isBlind && <TableHead>Name</TableHead>}
              {attributeColumns.map(col => (
                <TableHead key={col}>
                  <SortableHeader label={col} sortKey={col} sorts={sorts} onToggle={toggleSort} />
                </TableHead>
              ))}
              {isMyTurn && <TableHead className="sticky right-0 z-20 w-32 bg-background border-l" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map(player => {
              const inQueue = queue.includes(player.id);
              return (
                <TableRow key={player.id}>
                  <TableCell className="w-10">
                    <button
                      disabled={queueLoading}
                      onClick={() => inQueue ? onRemoveFromQueue(player.id) : onAddToQueue(player.id)}
                      className={`p-1 rounded transition-colors ${inQueue ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                      title={inQueue ? 'Remove from queue' : 'Add to queue'}
                    >
                      <Star className={`w-4 h-4 ${inQueue ? 'fill-primary' : ''}`} />
                    </button>
                  </TableCell>
                  {!isBlind && <TableCell className="font-medium">{player.name}</TableCell>}
                  {attributeColumns.map(col => (
                    <TableCell key={col}>{(player.attributes as Record<string, any>)[col] ?? '—'}</TableCell>
                  ))}
                  {isMyTurn && (
                    <TableCell className="sticky right-0 z-10 bg-background border-l">
                      <Button disabled={!!restrictionFor(player)} onClick={() => onPick(player)} size="sm" className="bg-primary text-primary-foreground">
                        Draft
                      </Button>
                      {restrictionFor(player) && <p className="text-xs text-amber-200 mt-1">{restrictionFor(player)}</p>}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {sorted.length === 0 && (
        <p className="text-muted-foreground text-center py-8">{players.length > 0 && coed && gender ? 'No available players match this gender.' : 'No players available'}</p>
      )}
    </div>
  );
}

export default CaptainDraft;
