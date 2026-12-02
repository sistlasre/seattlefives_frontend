import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, messageOf, pathPart } from "@/lib/api";
import type { DraftSnapshot, PickEvent } from "@/lib/types";

export type DraftAccess = { role: "board"; id: string } | { role: "captain" | "moderator"; token: string };

/** Initial/repeated snapshots never replay a reveal; only a newer pick event does. */
export function shouldReveal(previousVersion: number | null, event: PickEvent | null) {
  return previousVersion !== null && !!event && event.version > previousVersion &&
    (event.type === "pick" || event.type === "assign");
}

export function useDraft(access: DraftAccess) {
  const role = access.role;
  const token = access.role === "board" ? undefined : access.token;
  const id = access.role === "board" ? access.id : undefined;
  const [snapshot, setSnapshot] = useState<DraftSnapshot | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const connection = snapshot?.draft.status === "completed" ? "Completed" : "Polling · 3s";
  const [reveal, setReveal] = useState<PickEvent | null>(null);
  const current = useRef<DraftSnapshot | null>(null);
  const isCompleted = useRef(false);
  const mounted = useRef(false);
  const actionLock = useRef(false);
  const generation = useRef(0);

  const accept = useCallback((next: DraftSnapshot) => {
    if (!mounted.current) return;
    const previous = current.current;
    if (previous && next.draft.version < previous.draft.version) return;
    if (shouldReveal(previous?.draft.version ?? null, next.last_event)) setReveal(next.last_event);
    current.current = next;
    isCompleted.current = next.draft.status === "completed";
    setSnapshot(next);
    setError("");
  }, []);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    const draftId = current.current?.draft.id || id;
    const next = draftId
      ? await api<DraftSnapshot>(`/drafts/${pathPart(draftId)}`, { token, signal })
      : await api<DraftSnapshot>("/draft-access", { method: "POST", body: { token, role }, signal });
    if (!signal?.aborted) accept(next);
    return next;
  }, [id, token, role, accept]);

  useEffect(() => {
    mounted.current = true;
    ++generation.current;
    current.current = null;
    isCompleted.current = false;
    setSnapshot(null); setReveal(null); setError("");
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;
    const active = () => !controller.signal.aborted;
    const sync = async () => {
      try { return await refresh(controller.signal); }
      catch (err) { if (active()) setError(messageOf(err)); return null; }
    };
    const poll = async () => {
        await sync();
        if (active() && !isCompleted.current) {
            retry = setTimeout(() => void poll(), 3000);
        }
    };
    void poll();
    const onVisible = () => { if (document.visibilityState === "visible") void sync(); };
    window.addEventListener("online", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      mounted.current = false;
      controller.abort(); clearTimeout(retry);
      window.removeEventListener("online", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, token]);

  const act = useCallback(async (action: string, fields: Record<string, unknown> = {}) => {
    if (!current.current || actionLock.current || role === "board") return false;
    const epoch = generation.current;
    const state = current.current;
    actionLock.current = true; setPending(true); setError("");
    try {
      const next = await api<DraftSnapshot>(`/drafts/${pathPart(state.draft.id)}/actions`, {
        method: "POST", token, body: { ...fields, action, version: state.draft.version },
      });
      if (epoch === generation.current) accept(next);
      return true;
    } catch (err) {
      if (epoch === generation.current && mounted.current) {
        if (err instanceof ApiError && err.status === 409) {
          try { await refresh(); } catch { /* Preserve actionable mutation error. */ }
          setError("The draft changed before your action. State refreshed; review and try again.");
        } else setError(messageOf(err));
      }
      return false;
    } finally { actionLock.current = false; if (mounted.current && epoch === generation.current) setPending(false); }
  }, [token, role, accept, refresh]);

  return { snapshot, error, pending, connection, reveal, closeReveal: () => setReveal(null), refresh, act };
}
