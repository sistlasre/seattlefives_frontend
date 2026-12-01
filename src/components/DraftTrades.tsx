import { useState } from "react";
import type { DraftSnapshot, DraftTrade } from "@/lib/types";
import { pickLabel, tradableSlot } from "@/lib/draft-trades";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Act = (action: string, fields?: Record<string, unknown>) => Promise<boolean>;
type Props = { snapshot: DraftSnapshot; pending: boolean; act: Act };

export function TradeComposer({ snapshot, pending, act }: Props) {
  const { draft, captains, captain_id: me } = snapshot;
  const manager = snapshot.role === "moderator" || snapshot.role === "admin";
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(me || "");
  const [to, setTo] = useState("");
  const [give, setGive] = useState<string[]>([]);
  const [receive, setReceive] = useState<string[]>([]);
  const [review, setReview] = useState(false);
  const available = (snapshot.pick_slots || []).filter(slot => tradableSlot(draft, slot));
  const valid = from !== to && !!from && !!to && give.length > 0 && give.length === receive.length &&
    give.length <= 100 && give.every(id => available.some(s => s.id === id && s.owner_id === from)) &&
    receive.every(id => available.some(s => s.id === id && s.owner_id === to));
  const enabled = !!draft.trading_enabled && draft.status !== "completed";
  const resetPicks = () => { setGive([]); setReceive([]); setReview(false); };
  const submit = async () => {
    if (!valid || !enabled || pending) return;
    if (await act(manager ? "swap_picks" : "propose_trade", {
      from_captain_id: from, to_captain_id: to, give_pick_ids: give, receive_pick_ids: receive,
    })) { resetPicks(); setOpen(false); }
  };
  if (!enabled) return <p className="text-sm text-muted-foreground mb-4">
    {draft.status === "completed" ? "Trading is closed for this completed draft." : "Pick trading is disabled. A draft administrator can enable it in Settings."}
  </p>;
  return <section className="panel p-4 mb-4 space-y-4" aria-label="Pick trading">
    <Button variant="outline" onClick={() => { setOpen(!open); resetPicks(); }}>{open ? "Close trade composer" : manager ? "Swap picks" : "Propose trade"}</Button>
    {open && <>
      <p className="text-sm text-muted-foreground">Exchange the same number of picks on both sides. Made picks and the captains round cannot be traded. Previously acquired picks can be traded again.</p>
      <div className="grid md:grid-cols-2 gap-4">
        {([{ value: from, label: manager ? "Captain giving picks" : "Your captain", change: setFrom, ids: give, select: setGive, locked: !manager },
          { value: to, label: manager ? "Captain receiving picks" : "Trade with captain", change: setTo, ids: receive, select: setReceive, locked: false }] as const).map((side, index) =>
          <fieldset key={index} className="space-y-3" disabled={pending}>
            <label className="block text-sm font-medium">{side.label}
              <select className="form-control mt-2" value={side.value} disabled={side.locked}
                onChange={e => { side.change(e.target.value); side.select([]); setReview(false); }}>
                <option value="">Select captain</option>
                {captains.filter(c => side.locked || c.id !== (index === 0 ? to : from)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <p className="font-medium text-sm">{index === 0 ? "Picks to give" : "Picks to receive"} ({side.ids.length})</p>
            <div className="max-h-64 overflow-auto space-y-2">
              {available.filter(s => s.owner_id === side.value).map(slot => <label key={slot.id} className="flex gap-2 items-start text-sm">
                <input type="checkbox" checked={side.ids.includes(slot.id)} onChange={e =>
                  side.select(e.target.checked ? [...side.ids, slot.id] : side.ids.filter(id => id !== slot.id))} />
                <span>{pickLabel(slot.id, captains.length)}{slot.original_captain_id !== slot.owner_id && " · acquired in trade"}</span>
              </label>)}
              {side.value && !available.some(s => s.owner_id === side.value) && <p className="text-sm text-muted-foreground">No tradable picks.</p>}
            </div>
          </fieldset>)}
      </div>
      {give.length !== receive.length && <p role="status" className="text-amber-200">Both captains must give and receive the same number of picks.</p>}
      <Button disabled={pending || !valid} onClick={() => setReview(true)}>Review trade</Button>
    </>}
    <Dialog open={review} onOpenChange={setReview}><DialogContent className="max-h-[85vh] overflow-y-auto">
      <DialogHeader><DialogTitle>{manager ? "Confirm pick swap" : "Confirm trade proposal"}</DialogTitle>
        <DialogDescription>{manager ? "This swap takes effect immediately." : "Picks change owners only after the other captain accepts. Pending proposals do not reserve picks."}</DialogDescription></DialogHeader>
      <TradeSummary snapshot={snapshot} trade={{ from_captain_id: from, to_captain_id: to, give_pick_ids: give, receive_pick_ids: receive }} />
      {!valid && <p role="alert">The selected picks changed. Close this review and select available picks again.</p>}
      <DialogFooter><Button variant="outline" onClick={() => setReview(false)}>Back</Button>
        <Button disabled={pending || !valid || !enabled} onClick={() => void submit()}>{manager ? "Confirm swap" : "Send proposal"}</Button></DialogFooter>
    </DialogContent></Dialog>
  </section>;
}

type Exchange = Pick<DraftTrade, "from_captain_id" | "to_captain_id" | "give_pick_ids" | "receive_pick_ids">;
function TradeSummary({ snapshot, trade }: { snapshot: DraftSnapshot; trade: Exchange }) {
  return <div className="grid gap-4 text-sm">{[
    { captain: trade.from_captain_id, picks: trade.give_pick_ids },
    { captain: trade.to_captain_id, picks: trade.receive_pick_ids },
  ].map(side => <div key={side.captain}><p className="font-bold">{snapshot.captains.find(c => c.id === side.captain)?.name || "Captain"} gives:</p>
    <ul className="list-disc pl-5">{side.picks.map(id => <li key={id}>{pickLabel(id, snapshot.captains.length)}</li>)}</ul></div>)}</div>;
}

export function TradeHistory({ snapshot, pending, act }: Props) {
  const manager = snapshot.role === "admin" || snapshot.role === "moderator";
  const [confirm, setConfirm] = useState<{ id: string; action: "accept_trade" | "reject_trade" | "cancel_trade" } | null>(null);
  const selected = snapshot.trades?.find(t => t.id === confirm?.id);
  const canAccept = !!snapshot.draft.trading_enabled && snapshot.draft.status !== "completed";
  const canCancel = (trade: DraftTrade) => snapshot.role === "captain" && trade.created_by_role === "captain" &&
    trade.status === "pending" && trade.from_captain_id === snapshot.captain_id;
  const cancelling = confirm?.action === "cancel_trade";
  const confirmTitle = cancelling ? "Cancel this proposal?" :
    confirm?.action === "accept_trade" ? manager ? "Approve this trade?" : "Accept this trade?" : "Reject this trade?";
  const confirmLabel = cancelling ? "Confirm cancellation" :
    confirm?.action === "accept_trade" ? manager ? "Confirm approval" : "Confirm acceptance" : "Confirm rejection";
  const respond = async () => {
    if (!confirm || !selected || selected.status !== "pending" || pending ||
      (confirm.action === "accept_trade" && !canAccept) ||
      (confirm.action === "cancel_trade" && !canCancel(selected))) return;
    if (await act(confirm.action, { trade_id: confirm.id })) setConfirm(null);
  };
  return <section className="space-y-4" aria-label="Draft trades">
    <h2 className="text-xl font-bold">Trades</h2>
    {!snapshot.trades?.length && <p className="text-muted-foreground">No trades yet.</p>}
    {[...(snapshot.trades || [])].reverse().map(trade => <article className="panel p-4 space-y-3" key={trade.id}>
      <div className="flex flex-wrap gap-3 items-center"><strong className="capitalize">{trade.status}</strong>
        {(trade.from_captain_id === snapshot.captain_id || trade.to_captain_id === snapshot.captain_id) && <span className="text-primary text-sm">Your trade</span>}
        <span className="text-xs text-muted-foreground">{new Date(trade.created_at).toLocaleString()} · {trade.created_by_role === "captain"
          ? `Proposed by ${snapshot.captains.find(c => c.id === trade.from_captain_id)?.name || "Captain"}`
          : `${trade.created_by_role} swap`}</span>
      </div>
      <TradeSummary snapshot={snapshot} trade={trade} />
      {trade.reason && trade.reason !== "Declined by the receiving captain." &&
        <p className="text-sm text-muted-foreground">{trade.reason}</p>}
      {trade.resolved_at && <p className="text-xs text-muted-foreground">Resolved {new Date(trade.resolved_at).toLocaleString()}</p>}
      {trade.undone_at && <p className="text-sm text-muted-foreground">Undone {new Date(trade.undone_at).toLocaleString()}</p>}
      {canCancel(trade) && <Button variant="outline" disabled={pending}
        onClick={() => setConfirm({ id: trade.id, action: "cancel_trade" })}>Cancel proposal</Button>}
      {trade.status === "pending" && (manager || trade.to_captain_id === snapshot.captain_id) && <div className="flex gap-2">
        <Button disabled={pending || !canAccept} onClick={() => setConfirm({ id: trade.id, action: "accept_trade" })}>{manager ? "Approve trade" : "Accept trade"}</Button>
        {!manager && <Button variant="outline" disabled={pending} onClick={() => setConfirm({ id: trade.id, action: "reject_trade" })}>Reject trade</Button>}
        {!canAccept && <p className="text-sm text-muted-foreground">Trading is currently closed.</p>}
      </div>}
    </article>)}
    <Dialog open={!!confirm} onOpenChange={open => { if (!open) setConfirm(null); }}><DialogContent className="max-h-[85vh] overflow-y-auto">
      <DialogHeader><DialogTitle>{confirmTitle}</DialogTitle>
        <DialogDescription>{cancelling ? "Withdraw this pending proposal. No picks will change owners, and it will remain in trade history as cancelled."
          : "Review both sides before confirming. Acceptance immediately swaps ownership of these picks."}</DialogDescription></DialogHeader>
      {selected && <TradeSummary snapshot={snapshot} trade={selected} />}
      {selected?.status !== "pending" && <p role="alert">This proposal is no longer pending.</p>}
      <DialogFooter><Button variant="outline" onClick={() => setConfirm(null)}>{cancelling ? "Keep proposal" : "Cancel"}</Button>
        <Button disabled={pending || selected?.status !== "pending" || (confirm?.action === "accept_trade" && !canAccept) ||
          (cancelling && (!selected || !canCancel(selected)))}
          onClick={() => void respond()}>{confirmLabel}</Button></DialogFooter>
    </DialogContent></Dialog>
  </section>;
}
