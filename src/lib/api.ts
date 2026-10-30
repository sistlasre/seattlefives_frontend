export const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message: string, public status: number, public code: string) { super(message); }
}

/** Invitation capabilities are only sent in headers, never query strings or persisted. */
export async function api<T>(path: string, options: {
  method?: string; body?: unknown; token?: string; signal?: AbortSignal;
} = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method || "GET",
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { "X-Draft-Token": options.token } : {}),
      },
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      signal: options.signal, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("Unable to reach the server. Check your connection and try again.", 0, "network_error");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(payload?.error || "The request could not be completed.", response.status, payload?.code || "request_failed");
  return payload as T;
}

export const pathPart = (value: string) => encodeURIComponent(value);
export function calendarSubscriptionURL(leagueId: string, teamId: string, baseURL = API_URL): string {
  return new URL(
    `${baseURL.replace(/\/+$/, "")}/calendars/leagues/${pathPart(leagueId)}/teams/${pathPart(teamId)}`,
    window.location.origin,
  ).href;
}
export const messageOf = (error: unknown) => error instanceof Error ? error.message : "Something went wrong. Please try again.";
export function safeURL(value: string): string | undefined {
  try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined; }
  catch { return undefined; }
}
