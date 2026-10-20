import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Eye, EyeOff, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DraftEntry() {
  const [boardId, setBoardId] = useState("");
  const navigate = useNavigate();
  return <main className="max-w-5xl mx-auto px-6 py-20">
    <p className="eyebrow">DRAFT CENTRAL</p>
    <div className="grid md:grid-cols-2 gap-6 mt-12">
      <section className="panel p-8"><Users className="text-primary mb-5" /><h2 className="text-2xl font-bold">Captain’s room</h2><p className="text-muted-foreground mt-3 mb-7">Have an invitation? Join your draft, build a queue, and get ready for your turn.</p><Link className="action-link bg-primary text-primary-foreground" to="/draft/join">Join as captain</Link></section>
      <section className="panel p-8"><Eye className="text-primary mb-5" /><h2 className="text-2xl font-bold">Watch the board</h2><p className="text-muted-foreground mt-3 mb-5">Open the public board using the draft ID shared by your organizer.</p><form className="space-y-3" onSubmit={event => { event.preventDefault(); if (boardId.trim()) navigate(`/draft/board/${encodeURIComponent(boardId.trim())}`); }}><label className="sr-only" htmlFor="board-id">Draft ID</label><input id="board-id" className="form-control" value={boardId} onChange={event => setBoardId(event.target.value)} placeholder="Draft ID" required /><Button type="submit" variant="outline">Open board</Button></form></section>
    </div>
  </main>;
}
