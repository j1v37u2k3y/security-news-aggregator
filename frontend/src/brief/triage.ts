import type { FeedItem } from "../types";
import { cleanTitle } from "../titles";

/**
 * Threat-brief triage: derive the landing view's three ranked buckets from the
 * feed items the app already loads. Pure functions only, so the ranking is
 * deterministic and unit-testable.
 */

const MS_PER_HOUR = 3_600_000;

export const EXPLOITED_CAP = 10;
export const POC_CAP = 10;
export const RADAR_CAP = 7;

/** Freshness windows (hours) for the PoC and radar buckets. */
export const POC_WINDOW_HOURS = 72;
export const RADAR_WINDOW_HOURS = 36;
/**
 * Exploit sources publish in batches, so a short window can come up nearly
 * empty. When it holds fewer than MIN_BUCKET_ITEMS, widen to this window.
 */
export const FALLBACK_WINDOW_HOURS = 168;
export const MIN_BUCKET_ITEMS = 3;

/** At most this many PoC items about the same product, to avoid one batch crowding the list. */
export const MAX_PER_PRODUCT = 2;

/** Lower is better. Sources not listed rank after these. */
const SOURCE_PRIORITY: Record<string, number> = {
  zdi: 0,
  "exploit-db": 1,
  "github-advisories": 2,
  fulldisclosure: 3,
};
const UNLISTED_SOURCE_PRIORITY = 4;

const SEVERITY_RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const UNKNOWN_SEVERITY_RANK = 4;

export interface BriefBucket {
  items: FeedItem[];
  /** The freshness window actually applied, in hours (null = no window). */
  windowHours: number | null;
}

export interface ThreatBrief {
  exploited: BriefBucket;
  poc: BriefBucket;
  radar: BriefBucket;
  summary: string[];
}

function publishedMs(item: FeedItem): number | null {
  if (!item.published_at) return null;
  const ms = new Date(item.published_at).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** Newest first; undated items sort last. Stable for equal timestamps. */
function byNewest(a: FeedItem, b: FeedItem): number {
  const am = publishedMs(a);
  const bm = publishedMs(b);
  if (am === bm) return 0;
  if (am === null) return 1;
  if (bm === null) return -1;
  return bm - am;
}

/**
 * Keep items published within `hours` of `now`; if that leaves fewer than
 * MIN_BUCKET_ITEMS, widen to FALLBACK_WINDOW_HOURS.
 */
function withinWindow(
  items: FeedItem[],
  now: number,
  hours: number
): { items: FeedItem[]; windowHours: number } {
  const inside = (h: number) =>
    items.filter((item) => {
      const ms = publishedMs(item);
      return ms !== null && ms >= now - h * MS_PER_HOUR;
    });
  const primary = inside(hours);
  if (primary.length >= MIN_BUCKET_ITEMS || hours >= FALLBACK_WINDOW_HOURS) {
    return { items: primary, windowHours: hours };
  }
  return { items: inside(FALLBACK_WINDOW_HOURS), windowHours: FALLBACK_WINDOW_HOURS };
}

const ZDI_PREFIX = /^ZDI-\d+-\d+:\s*/i;
/** ZDI titles lead with vendor + product line ("Oracle Outside In ..."), so key on these words. */
const ZDI_KEY_WORDS = 2;

/**
 * Best-effort product name from a feed title, used to collapse near-duplicate
 * advisories (e.g. five ZDI entries for the same product in one batch).
 */
export function productName(title: string): string {
  const cleaned = cleanTitle(title);
  // CISA KEV: "CVE-… — Vendor Product — Description"
  const segments = cleaned.split(" — ");
  if (segments.length >= 3 && /^CVE-\d{4}-\d+$/i.test(segments[0].trim())) {
    return segments[1].trim();
  }
  const stripped = cleaned
    .replace(/^((re|fwd?)\s*:\s*)+/i, "") // mailing-list "Re: " / "Fwd: "
    .replace(/^\[[^\]]*\]\s*/, "") // Exploit-DB "[remote] ", advisory "[SYSS-2026-001]"
    .replace(/^:\s*/, "")
    .replace(ZDI_PREFIX, "") // ZDI "ZDI-26-1154: "
    .replace(/^\([^)]*\)\s*/, "") // "(Pwn2Own) "
    .trim();
  // The product usually precedes " - " (Exploit-DB) or ": " (Full Disclosure).
  return stripped.split(/\s+-\s+|:\s/)[0].trim() || stripped || cleaned;
}

/**
 * Normalised grouping key: the full product name (or the whole title when no
 * product delimiter is present), except ZDI titles, which group on their
 * leading vendor + product words.
 */
export function productKey(title: string): string {
  const key = productName(title).toLowerCase();
  if (!ZDI_PREFIX.test(cleanTitle(title))) return key;
  return key.split(/\s+/).slice(0, ZDI_KEY_WORDS).join(" ");
}

function pocRank(a: FeedItem, b: FeedItem): number {
  const cve = Number(!a.cve_id) - Number(!b.cve_id);
  if (cve !== 0) return cve;
  const src =
    (SOURCE_PRIORITY[a.source_id] ?? UNLISTED_SOURCE_PRIORITY) -
    (SOURCE_PRIORITY[b.source_id] ?? UNLISTED_SOURCE_PRIORITY);
  if (src !== 0) return src;
  const sev =
    (SEVERITY_RANK[a.severity ?? ""] ?? UNKNOWN_SEVERITY_RANK) -
    (SEVERITY_RANK[b.severity ?? ""] ?? UNKNOWN_SEVERITY_RANK);
  if (sev !== 0) return sev;
  return byNewest(a, b);
}

/** Drop repeated CVEs and cap items per product, preserving rank order. */
function collapseDuplicates(items: FeedItem[]): FeedItem[] {
  const seenCves = new Set<string>();
  const perProduct = new Map<string, number>();
  return items.filter((item) => {
    if (item.cve_id && seenCves.has(item.cve_id)) return false;
    const key = productKey(item.title);
    const count = perProduct.get(key) ?? 0;
    if (count >= MAX_PER_PRODUCT) return false;
    if (item.cve_id) seenCves.add(item.cve_id);
    perProduct.set(key, count + 1);
    return true;
  });
}

function buildExploited(items: FeedItem[]): BriefBucket {
  const exploited = items.filter((i) => i.is_actively_exploited).sort(byNewest);
  return { items: exploited.slice(0, EXPLOITED_CAP), windowHours: null };
}

function buildPoc(items: FeedItem[], now: number, exclude: Set<string>): BriefBucket {
  const candidates = items.filter((i) => i.has_poc && !exclude.has(i.id));
  const windowed = withinWindow(candidates, now, POC_WINDOW_HOURS);
  const ranked = collapseDuplicates([...windowed.items].sort(pocRank));
  return { items: ranked.slice(0, POC_CAP), windowHours: windowed.windowHours };
}

function buildRadar(items: FeedItem[], now: number, exclude: Set<string>): BriefBucket {
  // KEV entries are intel-category but belong to the exploited bucket, so they
  // never fill the radar.
  const candidates = items.filter(
    (i) =>
      (i.category === "news" || i.category === "intel") &&
      !i.is_actively_exploited &&
      !exclude.has(i.id)
  );
  const windowed = withinWindow(candidates, now, RADAR_WINDOW_HOURS);
  return {
    items: [...windowed.items].sort(byNewest).slice(0, RADAR_CAP),
    windowHours: windowed.windowHours,
  };
}

/** Longest headline (characters) quoted in the summary before it is cut at a word boundary. */
const HEADLINE_MAX = 60;

function shorten(text: string): string {
  if (text.length <= HEADLINE_MAX) return text;
  const cut = text.slice(0, HEADLINE_MAX);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Plain-language "Today's read": counts plus the headline items, one sentence per bucket. */
export function summarize(exploited: FeedItem[], poc: FeedItem[], radar: FeedItem[]): string[] {
  const lines: string[] = [];
  if (exploited.length > 0) {
    const n = exploited.length;
    const products = [...new Set(exploited.map((i) => shorten(productName(i.title))))].slice(0, 2);
    lines.push(
      `${n} ${n === 1 ? "vulnerability is" : "vulnerabilities are"} confirmed exploited in the wild (CISA KEV), most recently in ${listNames(products)}.`
    );
  }
  if (poc.length > 0) {
    const n = poc.length;
    lines.push(
      `${n} ${n === 1 ? "item has" : "items have"} public exploit code or a fresh advisory, led by ${shorten(productName(poc[0].title))}${poc[0].cve_id ? ` (${poc[0].cve_id})` : ""}.`
    );
  }
  if (radar.length > 0) {
    const n = radar.length;
    lines.push(`${n} ${n === 1 ? "news or intel story is" : "news and intel stories are"} on the radar.`);
  }
  if (lines.length === 0) {
    lines.push("Nothing urgent in the latest data. The full feed has everything else.");
  }
  return lines;
}

/**
 * Build the threat brief. `now` anchors the freshness windows; pass the feed's
 * build time so the brief describes the data it was built from.
 */
export function buildThreatBrief(items: FeedItem[], now: number): ThreatBrief {
  const exploited = buildExploited(items);
  const shownAfterExploited = new Set(exploited.items.map((i) => i.id));
  const poc = buildPoc(items, now, shownAfterExploited);
  const shown = new Set([...shownAfterExploited, ...poc.items.map((i) => i.id)]);
  const radar = buildRadar(items, now, shown);
  return {
    exploited,
    poc,
    radar,
    summary: summarize(exploited.items, poc.items, radar.items),
  };
}

/** The anchor time for freshness windows: the feed build time, else the clock. */
export function briefAnchor(generatedAt: string | null, fallbackNow: number): number {
  if (!generatedAt) return fallbackNow;
  const ms = new Date(generatedAt).getTime();
  return Number.isNaN(ms) ? fallbackNow : ms;
}
