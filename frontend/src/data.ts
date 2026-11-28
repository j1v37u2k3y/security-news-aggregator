import type { FeedItem, FeedsData, Filters, RECENCY_HOURS, Source } from "./types";

// import.meta.env.BASE_URL is Vite's configured base ("./" here), so data loads
// relative to index.html and works at a domain root or a project subpath alike.
const DATA_DIR = `${import.meta.env.BASE_URL}data/`;

const MS_PER_HOUR = 3_600_000;

/** Turn any thrown value from a data load into a short, human-readable message. */
export function describeError(err: unknown): string {
  // fetch() rejects with a TypeError when the file can't be reached.
  if (err instanceof TypeError) return "Couldn't load SecFeed data.";
  if (err instanceof Error && err.message) return err.message;
  return "Something went wrong.";
}

async function loadJson<T>(fileName: string): Promise<T> {
  const res = await fetch(`${DATA_DIR}${fileName}`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`Couldn't load ${fileName} (HTTP ${res.status}).`);
  return res.json() as Promise<T>;
}

export function loadFeeds(): Promise<FeedsData> {
  return loadJson<FeedsData>("feeds.json");
}

export function loadSources(): Promise<Source[]> {
  return loadJson<Source[]>("sources.json");
}

/**
 * Filter the pre-sorted feed items by category, source, recency window, and
 * keyword. Order is preserved, so the result stays newest-dated-first.
 */
export function filterItems(
  items: FeedItem[],
  filters: Filters,
  recencyHours: typeof RECENCY_HOURS
): FeedItem[] {
  const hours = recencyHours[filters.recency];
  const cutoff = hours !== undefined ? Date.now() - hours * MS_PER_HOUR : null;
  const query = filters.search.trim().toLowerCase();

  return items.filter((item) => {
    if (filters.category !== "all" && item.category !== filters.category) return false;
    if (filters.source_id !== "all" && item.source_id !== filters.source_id) return false;

    if (cutoff !== null) {
      // Undated items can't be shown to fall inside the window, so exclude them.
      if (!item.published_at) return false;
      const published = new Date(item.published_at).getTime();
      if (Number.isNaN(published) || published < cutoff) return false;
    }

    if (query) {
      const inTitle = item.title.toLowerCase().includes(query);
      const inSummary = (item.summary ?? "").toLowerCase().includes(query);
      const inTags = item.tags.some((tag) => tag.toLowerCase().includes(query));
      if (!inTitle && !inSummary && !inTags) return false;
    }

    return true;
  });
}
