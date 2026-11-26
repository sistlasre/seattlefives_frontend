import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DynamicField, RegistrationForm } from "@/components/RegistrationForm";
import { registrationAvailability, validateAnswers } from "@/lib/registration";
import { API_URL } from "@/lib/api";
import type { FormField } from "@/lib/types";
import { fields, jsonResponse, league } from "./fixtures";

function fillIdentity() {
  fireEvent.change(screen.getByLabelText("First name *"), { target: { value: "Alex" } });
  fireEvent.change(screen.getByLabelText("Last name *"), { target: { value: "Smith" } });
  fireEvent.change(screen.getByLabelText("Email *"), { target: { value: "alex@example.com" } });
  fireEvent.change(screen.getByLabelText("Gender *"), { target: { value: "non-binary" } });
}
function fillAnswers() {
  fireEvent.change(screen.getByLabelText(/Experience/), { target: { value: "0" } });
  fireEvent.change(screen.getByLabelText(/Position/), { target: { value: "QB" } });
  fireEvent.click(screen.getByLabelText(/I agree/)); fireEvent.click(screen.getByLabelText("Saturday"));
}
describe("public registration", () => {
  it.each(["league", "tournament"] as const)("registers for a non-coed %s without asking for or sending gender", async event_type => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ id: "reg-1", status: "active" }));
    vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={{ ...league, coed: false, event_type }} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    expect(screen.queryByLabelText("Gender *")).not.toBeInTheDocument();
    expect(screen.getByText(/No account required/)).not.toHaveTextContent(/gender/i);
    fireEvent.change(screen.getByLabelText("First name *"), { target: { value: "Alex" } });
    fireEvent.change(screen.getByLabelText("Last name *"), { target: { value: "Smith" } });
    fireEvent.change(screen.getByLabelText("Email *"), { target: { value: "alex@example.com" } });
    fillAnswers();
    fireEvent.click(screen.getByRole("button", { name: event_type === "tournament" ? "Join the tournament" : "Join the league" }));
    await screen.findByText("You’re in the Player Pool.");
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).not.toHaveProperty("gender");
  });
  it.each([
    { registration_open: false },
    { registration_ends_at: "2000-01-01T00:00:00Z" },
    { registration_starts_at: "2099-01-01T00:00:00Z" },
    { status: "past" as const },
  ])("accepts waitlist signups outside the active window: %j", async changes => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ id: "waiting", status: "waitlist" }));
    vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={{ ...league, ...changes, gender_capacities: { man: 1 } }} rosterUnavailable onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Join the league" })).not.toBeInTheDocument();
    fillIdentity(); fillAnswers();
    fireEvent.submit(screen.getByRole("button", { name: "Join the waitlist" }).closest("form")!);
    await screen.findByText("You’re on the waitlist.");
    expect(JSON.parse(fetcher.mock.calls[0][1].body).status).toBe("waitlist");
  });
  it("accepts closed-league substitutes but never offers tournament substitutes", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ id: "sub", status: "sublist" }));
    vi.stubGlobal("fetch", fetcher);
    const { unmount } = render(<RegistrationForm league={{ ...league, registration_open: false }} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    fillIdentity(); fillAnswers();
    fireEvent.click(screen.getByRole("button", { name: "Join the sub list" }));
    await screen.findByText("You’re on the substitute list.");
    expect(JSON.parse(fetcher.mock.calls[0][1].body).status).toBe("sublist");
    unmount();
    render(<RegistrationForm league={{ ...league, event_type: "tournament", registration_open: false }} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Join the waitlist" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Join the sub list" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Join the tournament" })).not.toBeInTheDocument();
  });
  it("preserves answers and switches to list-only signup if registration closes during submission", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(jsonResponse({ error: "Closed", code: "registration_closed" }, 409))
      .mockResolvedValueOnce(jsonResponse({ id: "waiting", status: "waitlist" }));
    vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={league} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    fillIdentity(); fillAnswers();
    fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("First name *")).toHaveValue("Alex");
    expect(screen.queryByRole("button", { name: "Join the league" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    await screen.findByText("You’re on the waitlist.");
    expect(JSON.parse(fetcher.mock.calls[1][1].body).status).toBe("waitlist");
  });
  it("submits typed dynamic answers, current form version, honeypot, and idempotency without authentication", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ id: "reg-1", status: "active" }));
    vi.stubGlobal("fetch", fetcher);
    const onRegistered = vi.fn();
    render(<RegistrationForm league={league} onRegistered={onRegistered} onFormChanged={vi.fn()} />);
    expect(screen.getByText(/Your email is private/)).toBeInTheDocument();
    fillIdentity(); fillAnswers(); fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await screen.findByText("You’re in the Player Pool.");
    const [url, request] = fetcher.mock.calls[0];
    expect(url).toBe(`${API_URL}/leagues/fall-coed/registrations`);
    expect(JSON.parse(request.body)).toMatchObject({
      first_name: "Alex", last_name: "Smith", email: "alex@example.com", gender: "non-binary",
      form_version: 3, website: "", idempotency_key: expect.any(String),
      answers: { experience: 0, position: "QB", waiver: true, days: ["Saturday"] },
    });
    expect(request.headers.Authorization).toBeUndefined();
    expect(request.headers["X-Draft-Token"]).toBeUndefined();
    expect(onRegistered).toHaveBeenCalledOnce();
  });
  it("reuses the idempotency key after an ambiguous network failure", async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(jsonResponse({ id: "reg-1", status: "active" }));
    vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={league} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    fillIdentity(); fillAnswers(); fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await screen.findByText("You’re in the Player Pool.");
    expect(JSON.parse(fetcher.mock.calls[0][1].body).idempotency_key).toBe(JSON.parse(fetcher.mock.calls[1][1].body).idempotency_key);
  });
  it("blocks missing checkbox-group answers before calling the backend", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={league} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    fillIdentity(); fillAnswers(); fireEvent.click(screen.getByLabelText("Saturday"));
    fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await screen.findByText("Available days is required.");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("preserves entered answers and disables resubmission when the form version changes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ error: "The form changed.", code: "form_changed" }, 409)));
    const changed = vi.fn();
    render(<RegistrationForm league={league} onRegistered={vi.fn()} onFormChanged={changed} />);
    fillIdentity(); fillAnswers(); fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await screen.findByText("The form changed.");
    expect(screen.getByLabelText("First name *")).toHaveValue("Alex");
    expect(screen.getByRole("button", { name: "Join the league" })).toBeDisabled();
    expect(changed).toHaveBeenCalledOnce();
  });
  it.each(["league", "tournament"] as const)("allows joining a full %s waitlist", async event_type => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ id: "waiting", status: "waitlist" }));
    vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={{ ...league, event_type, signup_count: 50 }} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    expect(screen.getByText(new RegExp(`This ${event_type} is at capacity`))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join the waitlist" })).toBeEnabled();
    fillIdentity(); fillAnswers();
    fireEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    await screen.findByText("You’re on the waitlist.");
    expect(JSON.parse(fetcher.mock.calls[0][1].body).status).toBe("waitlist");
  });
  it("changes the primary action with the selected gender and counts only active players", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ id: "waiting", status: "waitlist" }));
    vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={{ ...league, gender_capacities: { man: 1, woman: 0, "non-binary": 1 } }}
      registrations={[
        { id: "a", display_name: "Active A.", gender: "man", status: "active" },
        { id: "w", display_name: "Waiting W.", gender: "non-binary", status: "waitlist" },
        { id: "s", display_name: "Sub S.", gender: "non-binary", status: "sublist" },
      ]} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    fillIdentity(); fillAnswers();
    expect(screen.getByRole("button", { name: "Join the league" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Gender *"), { target: { value: "woman" } });
    expect(screen.getByText(/Female registration is at capacity/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Gender *"), { target: { value: "man" } });
    expect(screen.getByText(/Male registration is at capacity/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    await screen.findByText("You’re on the waitlist.");
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({ status: "waitlist", gender: "man" });
  });
  it.each([0, 50])("submits a substitute signup with %i active players", async signup_count => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ id: "sub", status: "sublist" }));
    vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={{ ...league, signup_count }} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    fillIdentity(); fillAnswers();
    fireEvent.click(screen.getByRole("button", { name: "Join the sub list" }));
    await screen.findByText("You’re on the substitute list.");
    expect(JSON.parse(fetcher.mock.calls[0][1].body).status).toBe("sublist");
  });
  it("does not offer substitutes for tournaments", () => {
    render(<RegistrationForm league={{ ...league, event_type: "tournament" }} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Join the sub list" })).not.toBeInTheDocument();
  });
  it("validates substitute answers before submitting and uses the primary action for keyboard submission", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse({ id: "active", status: "active" }));
    vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={league} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    fillIdentity(); fillAnswers();
    fireEvent.click(screen.getByLabelText("Saturday"));
    fireEvent.click(screen.getByRole("button", { name: "Join the sub list" }));
    await screen.findByText("Available days is required.");
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Saturday"));
    fireEvent.submit(screen.getByRole("button", { name: "Join the league" }).closest("form")!);
    await screen.findByText("You’re in the Player Pool.");
    expect(JSON.parse(fetcher.mock.calls[0][1].body).status).toBe("active");
  });
  it("waits for coed capacity data without blocking substitute registration", () => {
    render(<RegistrationForm league={{ ...league, gender_capacities: { man: 1 } }} rosterUnavailable onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Join the league" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Join the sub list" })).toBeEnabled();
  });
  it.each(["league_full", "gender_full"])("preserves answers and offers a waitlist retry after %s", async code => {
    const fetcher = vi.fn().mockResolvedValueOnce(jsonResponse({ error: "Full", code }, 409))
      .mockResolvedValueOnce(jsonResponse({ id: "waiting", status: "waitlist" }));
    vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={league} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    fillIdentity(); fillAnswers();
    fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("First name *")).toHaveValue("Alex");
    fireEvent.click(screen.getByRole("button", { name: "Join the waitlist" }));
    await screen.findByText("You’re on the waitlist.");
    const first = JSON.parse(fetcher.mock.calls[0][1].body), retry = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(retry.status).toBe("waitlist");
    expect(retry.idempotency_key).not.toBe(first.idempotency_key);
  });
  it("offers only list signups for closed leagues even when full", () => {
    render(<RegistrationForm league={{ ...league, signup_count: 50, registration_open: false }} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Registration is closed.");
    expect(screen.getByRole("button", { name: "Join the waitlist" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Join the sub list" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Join the league" })).not.toBeInTheDocument();
  });
  it.each(["text", "textarea", "email", "tel", "number", "date", "select", "radio", "checkbox", "checkboxes"] as const)("renders the supported %s field type", type => {
    const field: FormField = { id: "custom", label: "Custom question", type, required: false, help_text: "A helpful hint", options: ["Yes", "No"] };
    const change = vi.fn();
    const { container } = render(<DynamicField field={field} onChange={change} />);
    expect(screen.getByText("Custom question")).toBeInTheDocument();
    expect(screen.getByText("A helpful hint")).toBeInTheDocument();
    expect(container.querySelector(type === "textarea" ? "textarea" : type === "select" ? "select" : "input")).not.toBeNull();
  });
  it("validates options, required values, finite numbers, and registration windows", () => {
    expect(validateAnswers(fields, { experience: 0, position: "QB", waiver: true, days: ["Sunday"] })).toEqual({});
    expect(validateAnswers(fields, { experience: Infinity, position: "Kicker", days: ["Monday"] })).toMatchObject({ experience: expect.any(String), position: expect.any(String), waiver: expect.any(String), days: expect.any(String) });
    expect(registrationAvailability({ ...league, registration_open: false })).toMatch(/closed/);
    expect(registrationAvailability({ ...league, registration_starts_at: "2099-01-01T00:00:00Z" })).toMatch(/not opened/);
    expect(registrationAvailability({ ...league, registration_ends_at: "2000-01-01T00:00:00Z" })).toMatch(/closed/);
  });
  it("changes retry key if answers change", async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError("offline")); vi.stubGlobal("fetch", fetcher);
    render(<RegistrationForm league={league} onRegistered={vi.fn()} onFormChanged={vi.fn()} />);
    fillIdentity(); fillAnswers(); fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await screen.findByRole("alert");
    fireEvent.change(screen.getByLabelText(/Experience/), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Join the league" }));
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(JSON.parse(fetcher.mock.calls[0][1].body).idempotency_key).not.toBe(JSON.parse(fetcher.mock.calls[1][1].body).idempotency_key);
  });
});
