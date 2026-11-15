import type { FeedsResponse, Filters, RECENCY_HOURS, Source, Status } from "./types";

const BASE = "/api";

/** Error raised for a non-2xx API response. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Turn any thrown value from the API client into a short, human-readable message. */
export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    // A reverse proxy answers 502-504 when the backend process is down.
    if (err.status >= 502 && err.status <= 504) return `Can't reach the SecFeed backend (HTTP ${err.status}).`;
    if (err.status >= 500) return `The SecFeed backend hit an error (HTTP ${err.status}).`;
    return `The SecFeed backend rejected the request (HTTP ${err.status}).`;
  }
  // fetch() rejects with a TypeError when the server is unreachable.
  if (err instanceof TypeError) return "Can't reach the SecFeed backend.";
  if (err instanceof Error && err.message) return err.message;
  return "Something went wrong.";
}

async function get<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
  const url = new URL(BASE + path, window.location.origin);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }
  }
  const res = await fetch(url.toString());
  if (!res.ok) throw new ApiError(res.status, `API error ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

export async function fetchFeeds(
  filters: Filters,
  recencyHours: typeof RECENCY_HOURS,
  offset = 0,
  limit = 60
): Promise<FeedsResponse> {
  const hours = recencyHours[filters.recency];
  return get<FeedsResponse>("/feeds", {
    category: filters.category !== "all" ? filters.category : undefined,
    source_id: filters.source_id !== "all" ? filters.source_id : undefined,
    hours: hours,
    search: filters.search || undefined,
    offset,
    limit,
  });
}

export async function fetchSources(): Promise<Source[]> {
  return get<Source[]>("/sources");
}

export async function fetchStatus(): Promise<Status> {
  return get<Status>("/status");
}

export async function triggerRefresh(): Promise<{ success: boolean; new_items: number; message: string }> {
  const res = await fetch(BASE + "/refresh", { method: "POST" });
  if (!res.ok) throw new ApiError(res.status, `Refresh failed: ${res.status}`);
  return res.json();
}
