import type { DraftSnapshot, FormField, League } from "@/lib/types";

export const fields: FormField[] = [
  { id: "experience", label: "Experience", type: "number", required: true, help_text: "Years played", options: [] },
  { id: "position", label: "Position", type: "select", required: true, help_text: "", options: ["QB", "Receiver"] },
  { id: "waiver", label: "I agree to the waiver", type: "checkbox", required: true, help_text: "", options: [] },
  { id: "days", label: "Available days", type: "checkboxes", required: true, help_text: "", options: ["Saturday", "Sunday"] },
];
export const league: League = {
  id: "league-1", slug: "fall-coed", name: "Fall Coed", description: "Seattle flag football", status: "upcoming",
  visible: true, coed: true, capacity: 50, signup_count: 10, registration_open: true,
  registration_starts_at: "", registration_ends_at: "", start_date: "2026-10-10", end_date: "2026-12-12",
  schedule_notes: "Saturdays", locations: [{ name: "Green Lake", address: "Seattle", map_url: "" }],
  contact_email: "organizer@example.com", banner: { enabled: false, text: "", image_url: "", link_url: "" },
  form_fields: fields, form_version: 3, version: 5,
};
export function draftSnapshot(overrides: Partial<DraftSnapshot> = {}): DraftSnapshot {
  return {
    draft: {
      id: "draft-1", name: "Fall Draft", status: "active", current_round: 1, current_pick: 1, total_rounds: 3,
      attribute_columns: ["Player #", "Speed", "Private rating"], hidden_columns: ["Private rating"],
      name_column: "Name", include_captains_in_players: false, is_blind: true, version: 8,
    },
    captains: [
      { id: "c1", draft_id: "draft-1", name: "Captain One", draft_position: 1, color: "#10b981" },
      { id: "c2", draft_id: "draft-1", name: "Captain Two", draft_position: 2, color: "#3b82f6" },
    ],
    players: [
      { id: "p1", name: "Hidden Alice", attributes: { "Player #": "1", Speed: 7, "Private rating": "Secret-A" }, is_drafted: false, drafted_by: null, draft_round: null, draft_pick_number: null },
      { id: "p2", name: "Hidden Bob", attributes: { "Player #": "2", Speed: 9, "Private rating": "Secret-B" }, is_drafted: false, drafted_by: null, draft_round: null, draft_pick_number: null },
    ],
    captain_id: "c1", role: "captain", last_event: null, ...overrides,
  };
}
export const jsonResponse = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { "Content-Type": "application/json" },
});
