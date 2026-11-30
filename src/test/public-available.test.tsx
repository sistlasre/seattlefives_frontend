import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import DraftBoard from "@/pages/DraftBoard";
import type { Player } from "@/lib/types";
import { draftSnapshot, jsonResponse } from "./fixtures";

const player = (id: string, gender: string, speed: number): Player => ({
  id, name: id, attributes: { Gender: gender, Speed: speed, "Private rating": "Secret" },
  is_drafted: false, drafted_by: null, draft_round: null, draft_pick_number: null,
});

async function show(coed = true, blind = false, players = [
  player("Amy", "Female", 7), player("Zoe", "F", 9), player("Bob", "Male", 8),
  player("Taylor", "nonbinary", 6), player("Unknown", "", 5),
]) {
  const state = draftSnapshot({ role: "board", captain_id: null, players });
  state.draft = {
    ...state.draft, coed, is_blind: blind,
    attribute_columns: ["Gender", "Speed", "Private rating"], hidden_columns: ["Gender", "Private rating"],
  };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(state)));
  render(<MemoryRouter initialEntries={["/draft/board/draft-1"]}><Routes>
    <Route path="/draft/board/:draftId" element={<DraftBoard />} />
  </Routes></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button", { name: /Available/ }));
}

const names = () => screen.getAllByRole("row").slice(1)
  .map(row => within(row).getAllByRole("cell")[0].textContent);

it("filters public available players by normalized gender while retaining sorting and the total count", async () => {
  await show();
  const filter = screen.getByLabelText("Filter available players by gender");
  expect(names()).toEqual(["Amy", "Bob", "Taylor", "Unknown", "Zoe"]);
  fireEvent.change(filter, { target: { value: "woman" } });
  expect(names()).toEqual(["Amy", "Zoe"]);
  expect(screen.getByRole("button", { name: /Available \(5\)/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Speed/ }));
  expect(names()).toEqual(["Zoe", "Amy"]);
  fireEvent.change(filter, { target: { value: "man" } });
  expect(names()).toEqual(["Bob"]);
  fireEvent.change(filter, { target: { value: "non-binary" } });
  expect(names()).toEqual(["Taylor"]);
  fireEvent.change(filter, { target: { value: "undisclosed" } });
  expect(names()).toEqual(["Unknown"]);
  fireEvent.change(filter, { target: { value: "" } });
  expect(names()).toEqual(["Zoe", "Bob", "Amy", "Taylor", "Unknown"]);
  fireEvent.click(screen.getByRole("button", { name: "Clear sorting" }));
  expect(names()).toEqual(["Amy", "Bob", "Taylor", "Unknown", "Zoe"]);
  expect(screen.queryByRole("columnheader", { name: /Gender|Private rating/ })).not.toBeInTheDocument();
  expect(screen.queryByText("Secret")).not.toBeInTheDocument();
});

it("remembers the public available gender selection when switching tabs", async () => {
  await show();
  fireEvent.change(screen.getByLabelText("Filter available players by gender"), { target: { value: "woman" } });
  fireEvent.click(screen.getByRole("button", { name: "Board" }));
  fireEvent.click(screen.getByRole("button", { name: /Available/ }));
  expect(screen.getByLabelText("Filter available players by gender")).toHaveValue("woman");
  expect(names()).toEqual(["Amy", "Zoe"]);
});

it("keeps names and hidden attributes concealed when filtering a blind public list", async () => {
  await show(true, true);
  fireEvent.change(screen.getByLabelText("Filter available players by gender"), { target: { value: "woman" } });
  expect(screen.getAllByRole("row")).toHaveLength(3);
  expect(screen.queryByText("Amy")).not.toBeInTheDocument();
  expect(screen.queryByText("Zoe")).not.toBeInTheDocument();
  expect(screen.queryByText("Secret")).not.toBeInTheDocument();
  expect(screen.queryByRole("columnheader", { name: /Name|Gender|Private rating/ })).not.toBeInTheDocument();
});

it("distinguishes no gender matches from an empty available list and excludes drafted players", async () => {
  await show(true, false, [
    player("Bob", "M", 8),
    { ...player("Amy", "F", 7), is_drafted: true, drafted_by: "c1", draft_round: 1, draft_pick_number: 1 },
  ]);
  fireEvent.change(screen.getByLabelText("Filter available players by gender"), { target: { value: "woman" } });
  expect(screen.getByText("No available players match this gender.")).toBeInTheDocument();
  expect(screen.queryByText("Amy")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Filter available players by gender"), { target: { value: "" } });
  expect(names()).toEqual(["Bob"]);
});

it("shows the normal empty message when no players are available", async () => {
  await show(true, false, []);
  fireEvent.change(screen.getByLabelText("Filter available players by gender"), { target: { value: "woman" } });
  expect(screen.getByText("No players available")).toBeInTheDocument();
});

it("does not offer a gender filter for non-coed public boards", async () => {
  await show(false);
  expect(screen.queryByLabelText("Filter available players by gender")).not.toBeInTheDocument();
  expect(names()).toHaveLength(5);
});
