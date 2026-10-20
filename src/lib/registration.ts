import type { Answer, FormField, League } from "./types";

export function registrationAvailability(league: League, now = Date.now()): string | null {
  if (!league.registration_open) return "Registration is closed.";
  if (league.signup_count >= league.capacity) return "This league is full.";
  if (league.registration_starts_at && now < Date.parse(league.registration_starts_at)) return "Registration has not opened yet.";
  if (league.registration_ends_at && now > Date.parse(league.registration_ends_at)) return "Registration has closed.";
  return null;
}
export function validateAnswers(fields: FormField[], answers: Record<string, Answer>): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const value = answers[field.id];
    const empty = value === undefined || value === "" || value === false || (Array.isArray(value) && value.length === 0);
    if (field.required && empty) { errors[field.id] = `${field.label} is required.`; continue; }
    if (empty) continue;
    if (field.type === "number" && (typeof value !== "number" || !Number.isFinite(value))) errors[field.id] = "Enter a valid number.";
    if (field.type === "email" && (typeof value !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) errors[field.id] = "Enter a valid email address.";
    if (field.type === "date" && (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)))) errors[field.id] = "Enter a valid date.";
    if ((field.type === "select" || field.type === "radio") && !field.options.includes(String(value))) errors[field.id] = "Choose one of the listed options.";
    if (field.type === "checkboxes" && (!Array.isArray(value) || value.some(item => !field.options.includes(item)))) errors[field.id] = "Choose from the listed options.";
  }
  return errors;
}
