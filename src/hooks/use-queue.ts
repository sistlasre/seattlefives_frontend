import { useCallback, useEffect, useState } from "react";

export function useQueue(draftId?: string, captainId?: string) {
  const key = draftId && captainId ? `sf-queue:${draftId}:${captainId}` : null;
  const [state, setState] = useState<{ key: string | null; ids: string[] }>({ key: null, ids: [] });
  const [storageWarning, setStorageWarning] = useState("");
  useEffect(() => {
    if (!key) return;
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(key) || "[]");
      setState({ key, ids: Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [] });
    } catch { setState({ key, ids: [] }); setStorageWarning("Queue storage unavailable. Your queue will last for this visit only."); }
  }, [key]);
  const update = useCallback((change: (ids: string[]) => string[]) => {
    setState(previous => {
      const ids = change(previous.key === key ? previous.ids : []);
      try { if (key) localStorage.setItem(key, JSON.stringify(ids)); }
      catch { setStorageWarning("Queue storage unavailable. Your queue will last for this visit only."); }
      return { key, ids };
    });
  }, [key]);
  return {
    queue: state.key === key ? state.ids : [], storageWarning,
    addToQueue: (id: string) => update(ids => ids.includes(id) ? ids : [...ids, id]),
    removeFromQueue: (id: string) => update(ids => ids.filter(item => item !== id)),
    moveInQueue: (id: string, direction: "up" | "down") => update(ids => {
      const index = ids.indexOf(id), next = index + (direction === "up" ? -1 : 1);
      if (index < 0 || next < 0 || next >= ids.length) return ids;
      const result = [...ids]; [result[index], result[next]] = [result[next], result[index]]; return result;
    }),
  };
}
