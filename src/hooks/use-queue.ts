import { useCallback, useEffect, useRef, useState } from "react";
import { api, messageOf, pathPart } from "@/lib/api";

type QueueSession = { key: string; ids: string[]; active: boolean; ready: boolean; chain: Promise<void>; save?: (ids: string[]) => Promise<void> };
const playerIds = (value: unknown): string[] => {
  if (!Array.isArray(value) || value.some(id => typeof id !== "string")) throw new Error("Invalid saved queue.");
  return [...new Set(value)] as string[];
};

export function useQueue(draftId?: string, captainId?: string, token?: string) {
  const key = draftId && captainId ? `sf-queue:${draftId}:${captainId}` : null;
  const [state, setState] = useState<{ key: string | null; ids: string[] }>({ key: null, ids: [] });
  const [storageWarning, setStorageWarning] = useState("");
  const [loading, setLoading] = useState(false);
  const session = useRef<QueueSession | null>(null);
  useEffect(() => {
    if (!key) return;
    const current: QueueSession = { key, ids: [], active: true, ready: !token, chain: Promise.resolve() };
    session.current = current;
    setStorageWarning(""); setLoading(!!token);
    const cache = (ids: string[]) => {
      try { localStorage.setItem(key, JSON.stringify(ids)); }
      catch { /* Server persistence remains available without browser storage. */ }
    };
    try {
      current.ids = playerIds(JSON.parse(localStorage.getItem(key) || "[]"));
    } catch { setStorageWarning("Browser queue storage unavailable."); }
    setState({ key, ids: current.ids });
    if (token && draftId) {
      const path = `/drafts/${pathPart(draftId)}/queue`;
      current.save = async ids => {
        await api(path, { method: "POST", token, body: { player_ids: ids } });
        if (current.active) setStorageWarning("");
      };
      current.chain = (async () => {
        try {
          const result = await api<{ player_ids: string[] | null }>(path, { token });
          if (!current.active) return;
          if (result.player_ids === null) {
            if (current.ids.length) await current.save!(current.ids);
          } else {
            current.ids = playerIds(result.player_ids);
            cache(current.ids);
          }
          if (current.active) setState({ key, ids: current.ids });
        } catch (error) {
          if (current.active) setStorageWarning(`Queue could not sync across sessions. ${messageOf(error)} Your browser queue is still available; make a change to retry saving.`);
        } finally {
          current.ready = true;
          if (current.active) setLoading(false);
        }
      })();
    }
    return () => { current.active = false; if (session.current === current) session.current = null; };
  }, [key, token, draftId]);
  const update = useCallback((change: (ids: string[]) => string[]) => {
    const current = session.current;
    if (!key || !current || current.key !== key || !current.ready) return;
    const ids = change(current.ids);
    current.ids = ids;
    setState({ key, ids });
    try { localStorage.setItem(key, JSON.stringify(ids)); }
    catch { setStorageWarning("Browser queue storage unavailable."); }
    if (current.save) {
      current.chain = current.chain.then(() => current.save!(ids)).catch(error => {
        if (current.active) setStorageWarning(`Queue could not save across sessions. ${messageOf(error)} Make a queue change to retry.`);
      });
    }
  }, [key]);
  return {
    queue: state.key === key ? state.ids : [], storageWarning, loading,
    addToQueue: (id: string) => update(ids => ids.includes(id) ? ids : [...ids, id]),
    removeFromQueue: (id: string) => update(ids => ids.filter(item => item !== id)),
    moveInQueue: (id: string, direction: "up" | "down", visibleIds?: string[]) => update(ids => {
      const visible = visibleIds ? ids.filter(item => visibleIds.includes(item)) : ids;
      const position = visible.indexOf(id), target = position + (direction === "up" ? -1 : 1);
      if (position < 0 || target < 0 || target >= visible.length) return ids;
      const index = ids.indexOf(id), next = ids.indexOf(visible[target]);
      const result = [...ids]; [result[index], result[next]] = [result[next], result[index]]; return result;
    }),
  };
}
