import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export function CalendarSubscription({ url, teamName }: { url: string; teamName: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const [copying, setCopying] = useState(false);

  async function copy() {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(url);
      setStatus(`Subscription URL for ${teamName} copied.`);
    } catch {
      input.current?.focus();
      input.current?.select();
      setStatus("Could not copy automatically. Copy the selected URL manually.");
    } finally {
      setCopying(false);
    }
  }

  return <div className="panel p-5 space-y-3">
    <h3 className="font-bold text-center">{teamName} Calendar Subscription</h3>
    <input ref={input} className="form-control mt-1 w-full" readOnly value={url} onFocus={event => event.target.select()} />
    <div className="flex flex-col items-center space-y-2">
      <Button type="button" onClick={copy} disabled={copying}>Copy subscription URL</Button>
      <p role="status" className="text-sm" aria-live="polite">{status}</p>
    </div>
  </div>;
}
