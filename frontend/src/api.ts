import type { FeedsResponse, Filters, RECENCY_HOURS, Source, Status } from "./types";

const BASE = "/api";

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
  if (!res.ok) throw new Error(`API error ${res.status}: ${await res.text()}`);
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
  if (!res.ok) throw new Error(`Refresh failed: ${res.status}`);
  return res.json();
}
