export type Category = "news" | "exploits" | "tools" | "intel" | "community";

export interface FeedItem {
  id: string;
  title: string;
  url: string;
  source: string;
  source_id: string;
  category: Category;
  /** ISO 8601 UTC, or null when the feed supplied no usable publish date. */
  published_at: string | null;
  summary?: string;
  tags: string[];
  severity?: "critical" | "high" | "medium" | "low" | null;
  is_actively_exploited: boolean;
  has_poc: boolean;
  cve_id?: string;
  required_action?: string;
}

/** The static feeds.json payload produced by the build. Items arrive pre-sorted
 *  (newest dated first, undated last) so the client never re-orders them. */
export interface FeedsData {
  /** When the build fetched the feeds (ISO 8601 UTC), or null if unknown. */
  generated_at: string | null;
  count: number;
  items: FeedItem[];
}

/**
 * Result of the most recent fetch of a source:
 * ok = returned items, empty = fetched fine but returned nothing,
 * error = the fetch failed, pending = not fetched yet.
 */
export type SourceHealth = "ok" | "empty" | "error" | "pending";

export interface Source {
  id: string;
  name: string;
  url: string;
  category: Category;
  tags: string[];
  enabled: boolean;
  item_count: number;
  last_refresh: string | null;
  health: SourceHealth;
  error: string | null;
  last_success: string | null;
  undated_count: number;
}

export type RecencyOption = "all" | "1h" | "6h" | "24h" | "48h" | "7d";

export interface Filters {
  category: Category | "all";
  source_id: string;
  recency: RecencyOption;
  search: string;
}

export const RECENCY_HOURS: Record<RecencyOption, number | undefined> = {
  all: undefined,
  "1h": 1,
  "6h": 6,
  "24h": 24,
  "48h": 48,
  "7d": 168,
};

export const CATEGORY_META: Record<
  Category,
  { label: string; color: string; bgColor: string; dotColor: string }
> = {
  news: {
    label: "News",
    color: "text-blue-400",
    bgColor: "bg-blue-500/10 border-blue-500/20",
    dotColor: "bg-blue-400",
  },
  exploits: {
    label: "Exploits",
    color: "text-red-400",
    bgColor: "bg-red-500/10 border-red-500/20",
    dotColor: "bg-red-400",
  },
  tools: {
    label: "Tools",
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/10 border-emerald-500/20",
    dotColor: "bg-emerald-400",
  },
  intel: {
    label: "Intel",
    color: "text-orange-400",
    bgColor: "bg-orange-500/10 border-orange-500/20",
    dotColor: "bg-orange-400",
  },
  community: {
    label: "Community",
    color: "text-purple-400",
    bgColor: "bg-purple-500/10 border-purple-500/20",
    dotColor: "bg-purple-400",
  },
};
