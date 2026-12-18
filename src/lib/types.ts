export interface RulesSection { id: string; title: string; description: string }
export interface RulesPage { title: string; description: string; sections: RulesSection[]; version: number }
export type Gender = "man" | "woman" | "non-binary" | "undisclosed";
export const genderLabels: Record<Gender, string> = { man: "Male", woman: "Female", "non-binary": "Non-binary", undisclosed: "Other" };
export type Answer = string | number | boolean | string[];
export interface FormField {
  id: string; label: string;
  type: "text" | "textarea" | "email" | "tel" | "number" | "date" | "select" | "radio" | "checkbox" | "checkboxes";
  required: boolean; help_text: string; options: string[];
}
export interface Standing {
  rank: number; team_id: string; name: string; wins: number; losses: number; ties: number;
  points_for: number; points_allowed: number; point_differential: number;
}
export interface PickSlot {
  id: string; round: number; pick: number; overall: number | null;
  original_captain_id: string; owner_id: string; player_id: string | null;
}
export interface DraftTrade {
  id: string; from_captain_id: string; to_captain_id: string;
  give_pick_ids: string[]; receive_pick_ids: string[];
  status: "pending" | "accepted" | "rejected" | "cancelled" | "undone"; created_at: string;
  created_by_role: string; resolved_at?: string; undone_at?: string; reason?: string;
}
export interface League {
  event_type?: "league" | "tournament"; gender_capacities?: Partial<Record<Gender, number>>;
  id: string; slug: string; name: string; description: string; status: "upcoming" | "current" | "past";
  visible: boolean; coed: boolean; capacity: number; signup_count: number; registration_open: boolean;
  registration_starts_at: string; registration_ends_at: string; start_date: string; end_date: string;
  schedule_notes: string; locations: { name: string; address: string; map_url: string }[];
  contact_email: string; banner: { enabled: boolean; text: string; partner?: "" | "seattle_parks"; image_url: string; link_url: string };
  form_fields: FormField[]; form_version: number; version: number;
}
export type RegistrationStatus = "active" | "waitlist" | "sublist";
export interface PublicRegistration { id: string; display_name: string; gender?: Gender; status?: RegistrationStatus }
export interface Team { id: string; name: string; color: string }
export interface Game {
  is_playoff?: boolean; is_gow?: boolean; home_team_label?: string; away_team_label?: string;
  id: string; week: number; starts_at: string; duration_minutes: number; location: string; field: string;
  home_team_id: string; away_team_id: string; home_score: number | null; away_score: number | null;
  status: "scheduled" | "final" | "cancelled"; notes: string;
}
export interface Draft {
  trading_enabled?: boolean;
  coed?: boolean; team_gender_limits?: Partial<Record<'man'|'woman', number>>;
  id: string; name: string; status: "setup" | "active" | "paused" | "completed";
  current_round: number; current_pick: number; total_rounds: number;
  attribute_columns: string[]; hidden_columns: string[]; name_column: string;
  include_captains_in_players: boolean; is_blind: boolean; version: number;
}
export interface Captain { id: string; name: string; draft_id: string; draft_position: number; color: string }
export interface Player {
  id: string; name: string; attributes: Record<string, string | number | boolean | null>;
  is_drafted: boolean; drafted_by: string | null; draft_round: number | null; draft_pick_number: number | null;
}
export interface PickEvent { type: string; playerName: string; captainName: string; captainColor: string; version: number }
export interface DraftSnapshot {
  pick_slots?: PickSlot[]; current_captain_id?: string | null; trades?: DraftTrade[];
  draft: Draft; captains: Captain[]; players: Player[]; captain_id: string | null;
  role: "board" | "captain" | "moderator" | "admin"; last_event: PickEvent | null;
}
