import { useCallback, useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/api";

export function useApi<T>(path: string, retainOnReload = false) {
  const previousPath = useRef(path);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    if (!retainOnReload || previousPath.current !== path) setData(null);
    previousPath.current = path;
    setLoading(true); setError("");
    api<T>(path, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(err => {
      if (!controller.signal.aborted) setError(messageOf(err));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [path, revision, retainOnReload]);
  const reload = useCallback(() => setRevision(value => value + 1), []);
  return { data, error, loading, reload };
}
