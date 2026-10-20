import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useDraft } from "@/hooks/use-draft";
import { draftSnapshot, jsonResponse } from "./fixtures";

async function flush() {
  await act(async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); });
}

describe("HTTP draft polling", () => {
  it("polls snapshots, keeps capabilities out of URLs, deduplicates reveals, and stops on unmount", async () => {
    vi.useFakeTimers();
    try {
      // Old build environment settings cannot re-enable the removed transport.
      vi.stubEnv("VITE_WS_URL", "wss://obsolete.example.test/socket");
      const socket = vi.fn();
      vi.stubGlobal("WebSocket", socket);
      let state = draftSnapshot();
      const fetcher = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(state)));
      vi.stubGlobal("fetch", fetcher);
      const { result, unmount } = renderHook(() => useDraft({ role: "captain", token: "private-invite" }));
      await flush();
      expect(result.current.connection).toBe("Polling · 3s");
      expect(fetcher.mock.calls[0][0]).toMatch(/\/api\/draft-access$/);
      state = draftSnapshot({
        draft: { ...state.draft, version: 9 },
        last_event: { type: "pick", playerName: "Alice", captainName: "Captain One", captainColor: "#10b981", version: 9 },
      });
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); }); await flush();
      expect(result.current.reveal?.playerName).toBe("Alice");
      const snapshotCall = fetcher.mock.calls[1];
      expect(snapshotCall[0]).toMatch(/\/api\/drafts\/draft-1$/);
      expect(snapshotCall[0]).not.toContain("private-invite");
      expect(snapshotCall[1].headers["X-Draft-Token"]).toBe("private-invite");
      expect(socket).not.toHaveBeenCalled();
      expect(fetcher.mock.calls.some(([url]) => url.endsWith("/ticket"))).toBe(false);
      act(() => result.current.closeReveal());
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); }); await flush();
      expect(result.current.reveal).toBeNull();
      unmount();
      const calls = fetcher.mock.calls.length;
      await act(async () => { await vi.advanceTimersByTimeAsync(60000); });
      expect(fetcher).toHaveBeenCalledTimes(calls);
    } finally { vi.useRealTimers(); }
  });

  it("rejects out-of-order snapshots and does not replay an initial reveal", async () => {
    const state = draftSnapshot();
    const fetcher = vi.fn()
      .mockImplementationOnce(() => Promise.resolve(jsonResponse({ ...state, last_event: { type: "pick", playerName: "Alice", captainName: "Captain One", captainColor: "#10b981", version: 8 } })))
      .mockImplementationOnce(() => Promise.resolve(jsonResponse({ ...state, draft: { ...state.draft, version: 7 } })));
    vi.stubGlobal("fetch", fetcher);
    const { result } = renderHook(() => useDraft({ role: "board", id: "draft-1" }));
    await flush();
    expect(result.current.reveal).toBeNull();
    await act(async () => { await result.current.refresh(); });
    expect(result.current.snapshot?.draft.version).toBe(8);
    expect(result.current.reveal).toBeNull();
  });

  it("refreshes on reconnection and visibility recovery", async () => {
    const fetcher = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(draftSnapshot())));
    vi.stubGlobal("fetch", fetcher);
    const { unmount } = renderHook(() => useDraft({ role: "board", id: "draft-1" }));
    await flush();
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    act(() => window.dispatchEvent(new Event("online"))); await flush();
    act(() => document.dispatchEvent(new Event("visibilitychange"))); await flush();
    expect(fetcher).toHaveBeenCalledTimes(3);
    unmount();
    act(() => window.dispatchEvent(new Event("online"))); await flush();
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});
