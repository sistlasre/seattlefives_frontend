import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import CaptainDraft from "@/pages/CaptainDraft";
import type { Player } from "@/lib/types";
import { draftSnapshot, jsonResponse } from "./fixtures";

const players: Player[] = [
  { id: "a", name: "Amy", attributes: { Skill: 3, Gender: "Female" }, is_drafted: false, drafted_by: null, draft_round: null, draft_pick_number: null },
  { id: "b", name: "bob", attributes: { Skill: 3, Gender: "Male" }, is_drafted: false, drafted_by: null, draft_round: null, draft_pick_number: null },
  { id: "c", name: "Zoe", attributes: { Skill: 3, Gender: "F" }, is_drafted: false, drafted_by: null, draft_round: null, draft_pick_number: null },
  { id: "d", name: "Dan", attributes: { Skill: 1, Gender: "M" }, is_drafted: false, drafted_by: null, draft_round: null, draft_pick_number: null },
  { id: "e", name: "aaron", attributes: { Skill: 3, Gender: "Male" }, is_drafted: false, drafted_by: null, draft_round: null, draft_pick_number: null },
];

function show(queue: string[], coed = true, blind = false) {
  const state = draftSnapshot({ players });
  state.draft = { ...state.draft, coed, is_blind: blind, attribute_columns: ["Skill", "Gender"], hidden_columns: [] };
  const writes: string[][] = [];
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string, request: RequestInit) => {
    if (url.endsWith("/queue")) {
      if (request.method === "POST") {
        const ids: string[] = JSON.parse(String(request.body)).player_ids;
        writes.push(ids);
        return Promise.resolve(jsonResponse({ player_ids: ids }));
      }
      return Promise.resolve(jsonResponse({ player_ids: queue }));
    }
    return Promise.resolve(jsonResponse(state));
  }));
  render(<MemoryRouter initialEntries={["/draft/captain/token"]}><Routes>
    <Route path="/draft/captain/:inviteToken" element={<CaptainDraft/>}/>
  </Routes></MemoryRouter>);
  return writes;
}

const availableNames = () => screen.getAllByRole("row").slice(1)
  .map(row => within(row).getAllByRole("cell")[1].textContent);

it("prioritizes explicit captain sorts, then queue order, then case-insensitive name", async () => {
  show(["d", "c"]);
  await waitFor(() => expect(availableNames()).toEqual(["Dan", "Zoe", "aaron", "Amy", "bob"]));
  fireEvent.click(screen.getByRole("button", { name: /Skill/ }));
  expect(availableNames()).toEqual(["Zoe", "aaron", "Amy", "bob", "Dan"]);
  fireEvent.click(screen.getByRole("button", { name: /Skill/ }));
  expect(availableNames()).toEqual(["Dan", "Zoe", "aaron", "Amy", "bob"]);
  fireEvent.click(screen.getByRole("button", { name: "Clear sorting" }));
  expect(availableNames()).toEqual(["Dan", "Zoe", "aaron", "Amy", "bob"]);
  fireEvent.click(within(screen.getByText("Dan").closest("tr")!).getByTitle("Remove from queue"));
  expect(availableNames()).toEqual(["Zoe", "aaron", "Amy", "bob", "Dan"]);
});

it("filters a coed queue without changing saved order and reorders visible gender entries", async () => {
  const writes = show(["a", "b", "c", "d"]);
  await waitFor(() => expect(screen.getByRole("button", { name: /Queue \(4\)/ })).toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: /Queue \(4\)/ }));
  fireEvent.change(screen.getByLabelText("Filter queue by gender"), { target: { value: "woman" } });
  expect(screen.getByText("Amy")).toBeInTheDocument();
  expect(screen.getByText("Zoe")).toBeInTheDocument();
  expect(screen.queryByText("bob")).not.toBeInTheDocument();
  expect(writes).toHaveLength(0);
  fireEvent.click(screen.getAllByRole("button", { name: "Move player down in queue" })[0]);
  await waitFor(() => expect(writes.at(-1)).toEqual(["c", "b", "a", "d"]));
  expect(screen.getAllByRole("button", { name: "Move player up in queue" })[0]).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Filter queue by gender"), { target: { value: "non-binary" } });
  expect(screen.getByText("No queued players match this gender.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Filter queue by gender"), { target: { value: "" } });
  expect(screen.getByText("bob")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Remove player from queue" })).toHaveLength(4);
});

it("keeps blind names hidden while allowing coed queue filtering", async () => {
  show(["a", "b"], true, true);
  await waitFor(() => expect(screen.getByRole("button", { name: /Queue \(2\)/ })).toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: /Queue \(2\)/ }));
  fireEvent.change(screen.getByLabelText("Filter queue by gender"), { target: { value: "woman" } });
  expect(screen.queryByText("Amy")).not.toBeInTheDocument();
  expect(screen.queryByText("bob")).not.toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Remove player from queue" })).toHaveLength(1);
});

it("filters available players while preserving explicit sorts, queue priority, and total counts", async () => {
  const writes = show(["d", "c"]);
  await waitFor(() => expect(availableNames()).toEqual(["Dan", "Zoe", "aaron", "Amy", "bob"]));
  const filter = screen.getByLabelText("Filter available players by gender");
  fireEvent.change(filter, { target: { value: "man" } });
  expect(availableNames()).toEqual(["Dan", "aaron", "bob"]);
  expect(screen.getByRole("button", { name: /Available \(5\)/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Skill/ }));
  expect(availableNames()).toEqual(["aaron", "bob", "Dan"]);
  fireEvent.change(filter, { target: { value: "woman" } });
  expect(availableNames()).toEqual(["Zoe", "Amy"]);
  fireEvent.change(filter, { target: { value: "non-binary" } });
  expect(screen.getByText("No available players match this gender.")).toBeInTheDocument();
  fireEvent.change(filter, { target: { value: "" } });
  expect(availableNames()).toEqual(["Zoe", "aaron", "Amy", "bob", "Dan"]);
  expect(writes).toHaveLength(0);
});

it("keeps available and queue gender filters independent and remembers the available selection", async () => {
  show(["a", "b"]);
  await waitFor(() => expect(screen.getByRole("button", { name: /Queue \(2\)/ })).toBeInTheDocument());
  fireEvent.change(screen.getByLabelText("Filter available players by gender"), { target: { value: "woman" } });
  fireEvent.click(screen.getByRole("button", { name: /Queue \(2\)/ }));
  expect(screen.getByLabelText("Filter queue by gender")).toHaveValue("");
  fireEvent.change(screen.getByLabelText("Filter queue by gender"), { target: { value: "man" } });
  expect(screen.getByText("bob")).toBeInTheDocument();
  expect(screen.queryByText("Amy")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Available \(5\)/ }));
  expect(screen.getByLabelText("Filter available players by gender")).toHaveValue("woman");
  expect(availableNames()).toEqual(["Amy", "Zoe"]);
});

it("keeps blind names hidden while filtering available players", async () => {
  show([], true, true);
  const filter = await screen.findByLabelText("Filter available players by gender");
  fireEvent.change(filter, { target: { value: "woman" } });
  expect(screen.queryByText("Amy")).not.toBeInTheDocument();
  expect(screen.queryByText("Zoe")).not.toBeInTheDocument();
  expect(screen.queryByRole("columnheader", { name: "Name" })).not.toBeInTheDocument();
  expect(screen.getAllByRole("row")).toHaveLength(3);
});

it("does not offer a queue gender filter for non-coed drafts", async () => {
  show(["a"], false);
  await waitFor(() => expect(screen.getByRole("button", { name: /Queue \(1\)/ })).toBeInTheDocument());
  expect(screen.queryByLabelText("Filter available players by gender")).not.toBeInTheDocument();
  expect(availableNames()).toHaveLength(5);
  fireEvent.click(screen.getByRole("button", { name: /Queue \(1\)/ }));
  expect(screen.queryByLabelText("Filter queue by gender")).not.toBeInTheDocument();
});
