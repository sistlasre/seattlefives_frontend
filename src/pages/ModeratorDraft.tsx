import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useDraft } from "@/hooks/use-draft";
import { useMultiSort } from "@/hooks/use-multi-sort";
import { currentCaptainId } from "@/lib/draft-trades";
import { DraftBoardCell } from "@/components/DraftBoardCell";
import { TradeComposer, TradeHistory } from "@/components/DraftTrades";
import { DraftFeedback } from "@/components/DraftFeedback";
import { DraftRestrictions } from "@/components/DraftRestrictions";
import { pickRestriction } from "@/lib/draft-gender";
import { DraftPickReveal } from "@/components/DraftPickReveal";
import { SortableHeader } from "@/components/SortableHeader";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Player } from "@/lib/types";

export default function ModeratorDraft() {
  const { moderatorToken = "" } = useParams();
  const { snapshot, error, pending, connection, reveal, closeReveal, act } = useDraft({ role: "moderator", token: moderatorToken });
  const [tab, setTab] = useState<"players" | "board" | "captains" | "trades">("players");
  const [mode, setMode] = useState<"pick" | "assign" | "undo" | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState("");
  const [selectedCaptain, setSelectedCaptain] = useState("");
  const [review, setReview] = useState(false);
  const { sorted, sorts, toggleSort, clearSorts } = useMultiSort(snapshot?.players || []);
  if (!snapshot) return <DraftFeedback error={error} connection={connection} />;
  const { draft, captains, players } = snapshot;
  const current = captains.find(c => c.id === currentCaptainId(snapshot));
  const visibleColumns = draft.attribute_columns.filter(column => !draft.hidden_columns.includes(column));
  const available = sorted.filter(player => !player.is_drafted);
  const selected = available.find(player => player.id === selectedPlayer);
  const restrictionFor = (player: Player) => pickRestriction(draft, players, selectedCaptain, player);
  const restriction = selected ? restrictionFor(selected) : null;
  const rounds = [...(draft.include_captains_in_players ? [0] : []), ...Array.from({ length: draft.total_rounds }, (_, index) => index + 1)];
  const open = (next: typeof mode) => {
    setMode(next); setSelectedPlayer(""); setSelectedCaptain(current?.id || ""); setReview(false);
  };
  const confirm = async () => {
    if (!mode || pending || (mode !== "undo" && (!selected || !selectedCaptain || restriction))) return;
    const ok = await act(mode, mode === "undo" ? {} : { player_id: selectedPlayer, captain_id: selectedCaptain });
    if (ok) setMode(null);
  };
  return <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
    <DraftFeedback error={error} connection={connection} compact />
    <header className="flex flex-wrap justify-between items-center gap-4">
      <div><p className="eyebrow">MODERATOR CONSOLE</p><h1 className="text-3xl md:text-4xl font-bold mt-2">{draft.name}</h1><p className="text-muted-foreground mt-2">{draft.total_rounds} rounds · {draft.is_blind ? "Blind" : "Open"} draft · {draft.status}</p></div>
      <Link to={`/draft/board/${encodeURIComponent(draft.id)}`} className="text-primary underline">Public board</Link>
    </header>
    <div className="panel p-5 flex flex-wrap justify-between gap-5 items-center">
      <div><p className="text-sm text-muted-foreground">Round {draft.current_round} · Pick {draft.current_pick}</p><p className="text-xl font-bold">{draft.status === "active" ? `${current?.name || "Captain"} is on the clock` : draft.status === "completed" ? "Draft complete" : draft.status === "paused" ? "Draft paused" : "Waiting to start"}</p></div>
      <div className="flex flex-wrap gap-2">
        {(draft.status === "setup" || draft.status === "paused") && <Button disabled={pending} onClick={() => void act("status", { status: "active" })}>{draft.status === "setup" ? "Start draft" : "Resume"}</Button>}
        {draft.status === "active" && <Button variant="secondary" disabled={pending} onClick={() => void act("status", { status: "paused" })}>Pause</Button>}
        <Button variant="outline" disabled={pending || draft.status !== "active" || !available.length} onClick={() => open("pick")}>{draft.is_blind ? "Blind pick" : "Pick for captain"}</Button>
        <Button variant="outline" disabled={pending || !available.length} onClick={() => open("assign")}>Manual assign</Button>
        <Button variant="outline" disabled={pending || !players.some(p => p.is_drafted)} onClick={() => open("undo")}>Undo last pick</Button>
      </div>
    </div>
    <div className="flex gap-2 flex-wrap">{(["players", "captains", "board", "trades"] as const).map(item => <Button variant={tab === item ? "default" : "secondary"} key={item} onClick={() => setTab(item)}>{item === "players" ? `Players (${players.length})` : item === "captains" ? `Captains (${captains.length})` : item === "trades" ? "Trades" : "Draft board"}</Button>)}</div>
    {tab === "board" && <TradeComposer snapshot={snapshot} pending={pending} act={act} />}
    {tab === "trades" && <TradeHistory snapshot={snapshot} pending={pending} act={act} />}
    {tab === "players" && <div className="panel overflow-auto">
      {!!sorts.length && <div className="p-4 flex gap-3 text-sm flex-wrap"><span>Sorting by: {sorts.map(item => `${item.key} ${item.direction === "asc" ? "↑" : "↓"}`).join(", ")}</span><button className="text-primary" onClick={clearSorts}>Clear sorting</button></div>}
      <Table><TableHeader><TableRow><TableHead>Name</TableHead>{draft.attribute_columns.map(column => <TableHead key={column}><SortableHeader label={column} sortKey={column} sorts={sorts} onToggle={toggleSort} /></TableHead>)}<TableHead>Status</TableHead></TableRow></TableHeader>
        <TableBody>{sorted.map(player => <TableRow key={player.id}><TableCell>{player.is_drafted || !draft.is_blind ? player.name : <span className="italic text-muted-foreground">Hidden</span>}</TableCell>{draft.attribute_columns.map(column => <TableCell key={column}>{String(player.attributes[column] ?? "—")}</TableCell>)}<TableCell>{player.is_drafted ? `${captains.find(c => c.id === player.drafted_by)?.name || "Assigned"} (R${player.draft_round})` : "Available"}</TableCell></TableRow>)}</TableBody>
      </Table>
    </div>}
    {tab === "captains" && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{captains.map(captain => <div className="panel p-5" key={captain.id}><p className="font-bold"><span className="inline-block w-3 h-3 rounded-full mr-2" style={{ backgroundColor: captain.color }} />{captain.name}</p><p className="text-sm text-muted-foreground mt-2">Position #{captain.draft_position} · {players.filter(p => p.drafted_by === captain.id).length} players</p></div>)}</div>}
    {tab === "board" && <div className="panel overflow-auto"><Table><TableHeader><TableRow><TableHead>Round</TableHead>{captains.map(c => <TableHead key={c.id} style={{ color: c.color }}>{c.name}</TableHead>)}</TableRow></TableHeader><TableBody>{rounds.map(round => <TableRow key={round}><TableCell>{round === 0 ? "Captains" : `R${round}`}</TableCell>{captains.map(c => <TableCell key={c.id}><div className="space-y-2">
      <DraftBoardCell snapshot={snapshot} captainId={c.id} round={round} />
      </div></TableCell>)}</TableRow>)}</TableBody></Table></div>}
    <p className="text-sm text-muted-foreground">Draft setup, imports, invitations, and settings are managed in the separate administrator application.</p>
    <Dialog open={!!mode} onOpenChange={value => { if (!value && !pending) setMode(null); }}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader><DialogTitle>{mode === "undo" ? "Undo the last pick?" : review ? "Confirm your selection" : mode === "pick" ? "Pick for captain" : "Manually assign player"}</DialogTitle><DialogDescription>{mode === "undo" ? "Restore the server-recorded state before the last pick, including its turn and status." : mode === "assign" ? "Out-of-order assignments consume a future pick. Review the player and captain before confirming." : "Choose using the visible attributes. Names remain hidden in blind mode."}</DialogDescription></DialogHeader>
        {mode !== "undo" && <div className="overflow-y-auto space-y-4 min-h-0">
          <label className="block">Captain<select className="form-control mt-2" disabled={pending || review} value={selectedCaptain} onChange={event => setSelectedCaptain(event.target.value)}><option value="">Select captain</option>{captains.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label>
          <DraftRestrictions draft={draft} players={players} captainId={selectedCaptain}/>
          {restriction && <p role="alert" className="text-amber-200">{restriction}</p>}
          {review && selected ? <div className="panel p-5">{(!draft.is_blind || mode === "assign") && <p className="font-bold mb-3">{selected.name}</p>}<Attributes player={selected} columns={mode === "assign" ? draft.attribute_columns : visibleColumns} /></div> : <div className="overflow-auto rounded border border-border"><Table><TableHeader><TableRow><TableHead>Select</TableHead>{(!draft.is_blind || mode === "assign") && <TableHead>Name</TableHead>}{visibleColumns.map(column => <TableHead key={column}>{column}</TableHead>)}</TableRow></TableHeader><TableBody>{available.map((player, index) => <TableRow key={player.id} className={selectedPlayer === player.id ? "bg-primary/10" : ""}><TableCell><input aria-label={`Select player ${index + 1}`} type="radio" name="selected-player" disabled={!!restrictionFor(player)} checked={selectedPlayer === player.id} onChange={() => setSelectedPlayer(player.id)} />{restrictionFor(player) && <p className="text-xs text-amber-200">{restrictionFor(player)}</p>}</TableCell>{(!draft.is_blind || mode === "assign") && <TableCell>{player.name}</TableCell>}{visibleColumns.map(column => <TableCell key={column}>{String(player.attributes[column] ?? "—")}</TableCell>)}</TableRow>)}</TableBody></Table></div>}
        </div>}
        <DialogFooter><Button variant="outline" disabled={pending} onClick={() => setMode(null)}>Cancel</Button>
          {mode !== "undo" && !review ? <Button disabled={!selected || !selectedCaptain || !!restriction} onClick={() => setReview(true)}>Review selection</Button> : <Button disabled={pending || (mode !== "undo" && (!selected || !selectedCaptain || !!restriction))} onClick={() => void confirm()}>{pending ? "Saving…" : mode === "undo" ? "Confirm undo" : "Confirm pick"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
    {reveal && <DraftPickReveal open playerName={reveal.playerName} captainName={reveal.captainName} captainColor={reveal.captainColor} onClose={closeReveal} />}
  </main>;
}
function Attributes({ player, columns }: { player: Player; columns: string[] }) {
  return <dl className="space-y-2">{columns.map(column => <div className="flex justify-between gap-4" key={column}><dt className="text-muted-foreground">{column}</dt><dd>{String(player.attributes[column] ?? "—")}</dd></div>)}</dl>;
}
