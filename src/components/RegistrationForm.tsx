import { useRef, useState } from "react";
import { api, ApiError, messageOf, pathPart } from "@/lib/api";
import { registrationAvailability, validateAnswers } from "@/lib/registration";
import type { Answer, FormField, Gender, League, PublicRegistration, RegistrationStatus } from "@/lib/types";
import { genderLabels } from "@/lib/types";
import { Button } from "./ui/button";

export function DynamicField({ field, value, onChange, error }: {
  field: FormField; value?: Answer; onChange: (value: Answer) => void; error?: string;
}) {
  const id = `field-${field.id}`, helpId = `${id}-help`, errorId = `${id}-error`;
  const common = {
    id, name: field.id, required: field.required,
    "aria-describedby": [field.help_text ? helpId : "", error ? errorId : ""].filter(Boolean).join(" ") || undefined,
    "aria-invalid": !!error,
  };
  const textValue = typeof value === "string" || typeof value === "number" ? value : "";
  const group = field.type === "radio" || field.type === "checkboxes";
  const control = group ? <div className="space-y-2">
    {field.options.map((option, index) => <label className="flex gap-3 items-center font-normal" key={option}>
      <input type={field.type === "radio" ? "radio" : "checkbox"} name={field.id}
        id={`${id}-${index}`} value={option}
        checked={field.type === "radio" ? value === option : Array.isArray(value) && value.includes(option)}
        required={field.type === "radio" && field.required}
        aria-describedby={common["aria-describedby"]} aria-invalid={!!error}
        onChange={event => field.type === "radio" ? onChange(option) : onChange(event.target.checked
          ? [...(Array.isArray(value) ? value : []), option] : (Array.isArray(value) ? value : []).filter(item => item !== option))} />
      {option}
    </label>)}
  </div> : field.type === "checkbox" ? <input {...common} type="checkbox" checked={value === true} onChange={event => onChange(event.target.checked)} />
    : field.type === "select" ? <select {...common} className="form-control" value={textValue} onChange={event => onChange(event.target.value)}>
      <option value="">Choose an option</option>{field.options.map(option => <option key={option}>{option}</option>)}
    </select> : field.type === "textarea" ? <textarea {...common} className="form-control min-h-24" maxLength={5000} value={textValue} onChange={event => onChange(event.target.value)} />
      : <input {...common} className="form-control" type={field.type} maxLength={field.type === "number" ? undefined : 1000}
        step={field.type === "number" ? "any" : undefined} value={textValue}
        onChange={event => onChange(field.type === "number" && event.target.value !== "" ? Number(event.target.value) : event.target.value)} />;
  const label = <>{field.label}{field.required && <span aria-hidden="true"> *</span>}</>;
  const hints = <>{field.help_text && <p id={helpId} className="text-sm text-muted-foreground [&>a]:text-primary [&>a]:underline [&>a]:underline-offset-4 hover:[&>a]:opacity-80" dangerouslySetInnerHTML={{ __html: field.help_text }} />}{error && <p id={errorId} className="text-sm text-red-300">{error}</p>}</>;
  return group ? <fieldset className="space-y-2"><legend className="font-medium mb-2">{label}</legend>{control}{hints}</fieldset>
    : <div className="space-y-2"><label className={field.type === "checkbox" ? "flex gap-3 items-center" : "block font-medium"} htmlFor={id}>
      {field.type === "checkbox" ? <>{control}{label}</> : label}
    </label>{field.type !== "checkbox" && control}{hints}</div>;
}

export function RegistrationForm({ league, registrations = [], rosterUnavailable = false, onRegistered, onFormChanged }: {
  league: League; registrations?: PublicRegistration[]; rosterUnavailable?: boolean;
  onRegistered: () => void; onFormChanged: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState<RegistrationStatus | null>(null);
  const [gender, setGender] = useState<Gender | "">("");
  const [serverFull, setServerFull] = useState(false);
  const [serverClosed, setServerClosed] = useState(false);
  const [serverFullGender, setServerFullGender] = useState<Gender | "">("");
  const [pending, setPending] = useState(false);
  const [formChanged, setFormChanged] = useState(false);
  const lock = useRef(false);
  const submitIntent = useRef<"active" | "sublist">("active");
  // Preserve the key for retries of the exact payload; changed answers get a new key.
  const submission = useRef<{ serialized: string; key: string } | null>(null);
  const unavailable = registrationAvailability(league) || (serverClosed ? "Registration is closed." : null);
  const overallFull = league.signup_count >= league.capacity || serverFull;
  const limit = league.coed && gender ? league.gender_capacities?.[gender] : undefined;
  const genderFull = !!gender && (serverFullGender === gender || (limit !== undefined &&
    registrations.filter(member => (!member.status || member.status === "active") && member.gender === gender).length >= limit));
  const waitlist = !!unavailable || overallFull || genderFull;
  const checkingCapacity = !unavailable && !overallFull && league.coed && Object.keys(league.gender_capacities || {}).length > 0 && rosterUnavailable;
  const disabled = pending || formChanged;
  if (success) return <div className="rounded-xl border border-primary/50 bg-primary/10 p-6" role="status">
    <h3 className="text-2xl font-bold mb-2">{success === "waitlist" ? "You’re on the waitlist." : success === "sublist" ? "You’re on the substitute list." : "You’re in the Player Pool."}</h3>
    <p>{success === "active" ? "Your registration was received." : "Your registration was received. This does not reserve a regular player spot."} Contact the organizer if you need to change or remove it.</p>
  </div>;
  return <form className="space-y-5" onSubmit={async event => {
    event.preventDefault();
    if (lock.current || formChanged) return;
    const form = event.currentTarget;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const substitute = (submitter?.getAttribute("value") ?? submitIntent.current) === "sublist";
    submitIntent.current = "active";
    if ((!substitute && checkingCapacity) || (substitute && league.event_type === "tournament")) return;
    if (!form.reportValidity()) return;
    const nextErrors = validateAnswers(league.form_fields, answers);
    setErrors(nextErrors); if (Object.keys(nextErrors).length) return;
    const values = new FormData(form);
    const payload = {
      first_name: String(values.get("first_name") || "").trim(),
      last_name: String(values.get("last_name") || "").trim(),
      email: String(values.get("email") || "").trim(),
      status: substitute ? "sublist" : waitlist ? "waitlist" : "active",
      ...(league.coed ? { gender: values.get("gender") as Gender } : {}),
      answers, form_version: league.form_version, website: String(values.get("website") || ""),
    };
    if (!payload.first_name || !payload.last_name) { setMessage("First and last name are required."); return; }
    const serialized = JSON.stringify(payload);
    if (submission.current?.serialized !== serialized) submission.current = { serialized, key: crypto.randomUUID() };
    lock.current = true; setPending(true); setMessage("");
    try {
      const result = await api<{ id: string; status: RegistrationStatus }>(`/leagues/${pathPart(league.slug)}/registrations`, {
        method: "POST", body: { ...payload, idempotency_key: submission.current!.key },
      });
      setSuccess(result.status); onRegistered();
    } catch (err) {
      setMessage(messageOf(err));
      if (err instanceof ApiError && err.code === "registration_closed") {
        setServerClosed(true);
        setMessage("Regular registration closed while you were registering. Your answers are saved. You can join a list instead.");
      }
      if (err instanceof ApiError && (err.code === "league_full" || err.code === "gender_full")) {
        if (err.code === "league_full") setServerFull(true);
        else setServerFullGender(gender);
        setMessage("Capacity filled while you were registering. Your answers are saved. Select “Join the waitlist” to join instead.");
      }
      if (err instanceof ApiError && err.status === 409 && /form/i.test(err.code)) {
        setFormChanged(true); onFormChanged();
      }
    } finally { lock.current = false; setPending(false); }
  }}>
    <p className="rounded-lg border border-border bg-secondary/50 p-4 text-sm text-muted-foreground">
      No account required. Your first name and last initial{league.coed ? ", along with your selected gender," : ""} appear in the public player pool, waitlist, or substitute list you join.
      Your email is private to event organizers. Organizers may use your full name{league.coed ? ", gender," : ""} and selected custom answers in a draft. Contact the organizer for changes or removal.
    </p>
    {unavailable && <p role="status" className="text-amber-200">{unavailable} {league.event_type === "tournament" ? "You can still join the waitlist." : "You can still join the waitlist or sub list."}</p>}
    <div aria-live="polite">
      {(overallFull || genderFull) &&
        <p className="rounded-lg border border-amber-300/50 bg-amber-300/10 p-4 text-amber-200">
          {overallFull ?
              `This ${league.event_type === "tournament" ? "tournament" : "league"} is at capacity.` :
              `${genderLabels[gender as Gender]} registration is at capacity.`
          } {!unavailable && <>You can join the waitlist instead.</>}
        </p>
      }
      {checkingCapacity && !unavailable && <p className="text-sm text-muted-foreground">Gender capacity is unavailable until the player pool loads.{league.event_type !== "tournament" && " You can still join the substitute list."}</p>}
    </div>
    <fieldset disabled={disabled} className="space-y-5">
      <legend className="sr-only">Player registration</legend>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block space-y-2">First name *<input className="form-control" name="first_name" required autoComplete="given-name" maxLength={100} /></label>
        <label className="block space-y-2">Last name *<input className="form-control" name="last_name" required autoComplete="family-name" maxLength={100} /></label>
      </div>
      <label className="block space-y-2">Email *<input className="form-control" type="email" name="email" required autoComplete="email" maxLength={254} /></label>
      {league.coed && <label className="block space-y-2">Gender *<select className="form-control" name="gender" required value={gender} onChange={event => { setGender(event.target.value as Gender); setMessage(""); }}>
        <option value="" disabled>Choose gender</option>{(Object.keys(genderLabels) as Gender[]).map(gender => <option key={gender} value={gender}>{genderLabels[gender]}</option>)}
      </select></label>}
      <div className="honeypot" aria-hidden="true">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {league.form_fields.map(field => <DynamicField key={field.id} field={field} value={answers[field.id]} error={errors[field.id]}
        onChange={value => setAnswers(previous => ({ ...previous, [field.id]: value }))} />)}
    </fieldset>
    {message && <p role="alert" className="text-red-300">{message}</p>}
    {formChanged && <p>Registration questions changed. Refresh this page and review the updated form before resubmitting.</p>}
    <Button size="lg" className="w-full" type="submit" onClick={() => { submitIntent.current = "active"; }} disabled={disabled || checkingCapacity}>
      {pending ? "Submitting…" : waitlist ? "Join the waitlist" : league.event_type === "tournament" ? "Join the tournament" : "Join the league"}
    </Button>
    {league.event_type !== "tournament" &&
      <>
        <Button size="lg" variant="outline" className="w-full" type="submit" name="status" value="sublist" onClick={() => { submitIntent.current = "sublist"; }} disabled={disabled}>
          Join the sub list
        </Button>
        <p style={{ marginTop: '0.5rem' }} className="pt-0 text-center text-sm text-muted-foreground">
          Can't make most weeks? Sub list might be the move
        </p>
      </>
    }
  </form>;
}
