import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useQueue } from "@/hooks/use-queue";
import { useMultiSort } from "@/hooks/use-multi-sort";
import { jsonResponse } from "./fixtures";

it("defaults to case-insensitive names and alphabetizes ties after every explicit sort", () => {
  const items = [
    { name: "Zoe", attributes: { Skill: 2, Gender: "Female" } },
    { name: "beta", attributes: { Skill: 1, Gender: "Male" } },
    { name: "Alpha", attributes: { Skill: 2, Gender: "female" } },
    { name: "aaron", attributes: { Skill: 1, Gender: "Male" } },
  ];
  const { result } = renderHook(() => useMultiSort(items));
  const names = () => result.current.sorted.map(player => player.name);
  expect(names()).toEqual(["aaron", "Alpha", "beta", "Zoe"]);
  act(() => result.current.toggleSort("Skill"));
  expect(names()).toEqual(["Alpha", "Zoe", "aaron", "beta"]);
  act(() => result.current.toggleSort("Skill"));
  expect(names()).toEqual(["aaron", "beta", "Alpha", "Zoe"]);
  act(() => result.current.clearSorts());
  act(() => result.current.toggleSort("Gender"));
  expect(names()).toEqual(["aaron", "beta", "Alpha", "Zoe"]);
  expect(items.map(player => player.name)).toEqual(["Zoe", "beta", "Alpha", "aaron"]);
});

it("restores a token-authenticated captain queue after browser storage is cleared", async () => {
  let saved: string[] | null = null;
  const fetcher = vi.fn().mockImplementation((_url: string, request: RequestInit) => {
    if (request.method === "POST") saved = JSON.parse(String(request.body)).player_ids;
    return Promise.resolve(jsonResponse({ player_ids: saved }));
  });
  vi.stubGlobal("fetch", fetcher);
  const first = renderHook(() => useQueue("d", "c", "captain-capability"));
  await waitFor(() => expect(first.result.current.loading).toBe(false));
  act(() => { first.result.current.addToQueue("p1"); first.result.current.addToQueue("p2"); });
  act(() => first.result.current.moveInQueue("p2", "up"));
  await waitFor(() => expect(saved).toEqual(["p2", "p1"]));
  expect(Object.keys(localStorage)).toEqual(["sf-queue:d:c"]);
  expect(JSON.stringify(localStorage)).not.toContain("captain-capability");
  first.unmount(); localStorage.clear();
  const second = renderHook(() => useQueue("d", "c", "captain-capability"));
  await waitFor(() => expect(second.result.current.queue).toEqual(["p2", "p1"]));
  for (const [url, request] of fetcher.mock.calls) {
    expect(url).toMatch(/\/drafts\/d\/queue$/);
    expect(request.headers["X-Draft-Token"]).toBe("captain-capability");
  }
  act(() => second.result.current.removeFromQueue("p2"));
  act(() => second.result.current.removeFromQueue("p1"));
  await waitFor(() => expect(saved).toEqual([]));
});

it("serializes queue writes so a slow earlier save cannot overwrite a newer reorder", async () => {
  let release!: () => void;
  const writes: string[][] = [];
  const fetcher = vi.fn().mockImplementation(async (_url: string, request: RequestInit) => {
    if (request.method !== "POST") return jsonResponse({ player_ids: [] });
    const ids = JSON.parse(String(request.body)).player_ids;
    writes.push(ids);
    if (writes.length === 1) await new Promise<void>(resolve => { release = resolve; });
    return jsonResponse({ player_ids: ids });
  });
  vi.stubGlobal("fetch", fetcher);
  const { result } = renderHook(() => useQueue("d", "c", "token"));
  await waitFor(() => expect(result.current.loading).toBe(false));
  act(() => result.current.addToQueue("p1"));
  await waitFor(() => expect(writes).toHaveLength(1));
  act(() => { result.current.addToQueue("p2"); result.current.moveInQueue("p2", "up"); });
  expect(writes).toHaveLength(1);
  await act(async () => release());
  await waitFor(() => expect(writes).toEqual([["p1"], ["p1", "p2"], ["p2", "p1"]]));
});

it("migrates a browser queue only if the server has never saved one", async () => {
  localStorage.setItem("sf-queue:d:c", JSON.stringify(["p2", "p1"]));
  const fetcher = vi.fn().mockImplementation((_url: string, request: RequestInit) =>
    Promise.resolve(jsonResponse({ player_ids: request.method === "POST" ? ["p2", "p1"] : null })));
  vi.stubGlobal("fetch", fetcher);
  const first = renderHook(() => useQueue("d", "c", "token"));
  await waitFor(() => expect(first.result.current.loading).toBe(false));
  expect(fetcher.mock.calls.filter(([, request]) => request.method === "POST")).toHaveLength(1);
  first.unmount();
  fetcher.mockClear().mockResolvedValue(jsonResponse({ player_ids: [] }));
  const second = renderHook(() => useQueue("d", "c", "token"));
  await waitFor(() => expect(second.result.current.loading).toBe(false));
  expect(second.result.current.queue).toEqual([]);
  expect(fetcher.mock.calls.filter(([, request]) => request.method === "POST")).toHaveLength(0);
});

it("retains the browser queue and warns when cross-session storage is unavailable", async () => {
  localStorage.setItem("sf-queue:d:c", JSON.stringify(["p1"]));
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
  const { result } = renderHook(() => useQueue("d", "c", "token"));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.queue).toEqual(["p1"]);
  expect(result.current.storageWarning).toMatch(/could not sync across sessions/);
  act(() => result.current.addToQueue("p2"));
  await waitFor(() => expect(result.current.storageWarning).toMatch(/could not save across sessions/));
  expect(JSON.parse(localStorage.getItem("sf-queue:d:c")!)).toEqual(["p1", "p2"]);
});
