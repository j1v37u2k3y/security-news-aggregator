import type { FeedItem } from "../types";
import { CATEGORY_META } from "../types";
import { BionicText } from "../readable-mode/BionicText";
import { cleanTitle } from "../titles";
import { CopyCveButton } from "./CopyCveButton";

interface FeedCardProps {
  item: FeedItem;
  /** Collapse repeated vendor/product words in the title (threat brief only). */
  cleanTitles?: boolean;
}

/**
 * Return the URL only when it is an absolute http(s) link, otherwise undefined.
 * Feeds are untrusted input: a malicious or compromised feed could supply a
 * `javascript:` (or other scheme) URL that would execute on click if rendered
 * straight into an href.
 */
function safeHref(url: string): string | undefined {
  try {
    const { protocol } = new URL(url);
    if (protocol === "http:" || protocol === "https:") return url;
  } catch {
    // Malformed or relative URL — reject it.
  }
  return undefined;
}

function formatAge(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SeverityBadge({ severity }: { severity: string }) {
  const colors: Record<string, string> = {
    critical: "bg-red-500/20 text-red-400 border-red-500/30",
    high: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    low: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  };
  const cls = colors[severity] ?? "bg-slate-500/20 text-slate-400 border-slate-500/30";
  return (
    <span className={`px-1.5 py-0.5 text-[11px] font-mono font-medium uppercase rounded border ${cls}`}>
      {severity}
    </span>
  );
}

export function FeedCard({ item, cleanTitles = false }: FeedCardProps) {
  const meta = CATEGORY_META[item.category];
  const href = safeHref(item.url);
  const title = cleanTitles ? cleanTitle(item.title) : item.title;

  return (
    <article className="rm-card group relative bg-surface-2 border border-border hover:border-border-bright rounded-lg p-5 transition-all hover:bg-surface-3 flex flex-col gap-3">
      {/* Actively exploited accent */}
      {item.is_actively_exploited && (
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-linear-to-r/srgb from-red-500 to-orange-500 rounded-t-lg" />
      )}

      {/* Top row: badges + time */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Category */}
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full border ${meta.bgColor} ${meta.color}`}
        >
          <span className={`w-1 h-1 rounded-full ${meta.dotColor}`} />
          {meta.label}
        </span>

        {/* Actively exploited badge */}
        {item.is_actively_exploited && (
          <span className="px-2 py-0.5 text-[11px] font-mono font-medium rounded-full bg-red-500/15 text-red-400 border border-red-500/30 flex items-center gap-1">
            <span className="w-1 h-1 rounded-full bg-red-400 animate-pulse" />
            ACTIVELY EXPLOITED
          </span>
        )}

        {/* PoC badge */}
        {item.has_poc && !item.is_actively_exploited && (
          <span className="px-2 py-0.5 text-[11px] font-mono rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20">
            PoC
          </span>
        )}

        {/* Severity */}
        {item.severity && <SeverityBadge severity={item.severity} />}

        {/* CVE ID */}
        {item.cve_id && <CopyCveButton cveId={item.cve_id} />}

        <div className="flex-1" />

        {/* Time */}
        {item.published_at ? (
          <time
            dateTime={item.published_at}
            title={formatDate(item.published_at)}
            className="text-xs text-slate-400 shrink-0 tabular-nums"
          >
            {formatAge(item.published_at)}
          </time>
        ) : (
          <span
            title="This source didn't provide a publish date, so it's listed after dated items"
            className="text-xs text-slate-500 italic shrink-0"
          >
            undated
          </span>
        )}
      </div>

      {/* Title */}
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="block group-hover:text-white text-slate-50 text-[15px] font-semibold leading-snug line-clamp-3 transition-colors focus:outline-hidden focus-visible:underline"
        >
          <BionicText text={title} />
        </a>
      ) : (
        <span
          title="This item's link was omitted because it isn't a valid http(s) URL"
          className="block text-slate-50 text-[15px] font-semibold leading-snug line-clamp-3"
        >
          <BionicText text={title} />
        </span>
      )}

      {/* Summary */}
      {item.summary && (
        <p className="text-[13px] text-slate-400 leading-relaxed line-clamp-3">
          <BionicText text={item.summary} />
        </p>
      )}

      {/* Required action (CISA KEV) */}
      {item.required_action && (
        <div className="text-[13px] leading-relaxed text-orange-200/90 bg-orange-500/5 border border-orange-500/15 rounded px-3 py-2">
          <span className="font-mono text-orange-400 font-medium">Action required: </span>
          <BionicText text={item.required_action} />
        </div>
      )}

      {/* Footer: source + tags */}
      <div className="flex items-center gap-2 mt-auto pt-2 border-t border-border/60">
        <span className="text-xs font-medium text-slate-300 shrink-0">{item.source}</span>

        {/* Tags clip rather than wrap so the footer stays one tidy line */}
        <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
          {item.tags
            .filter((t) => !["news", "exploits", "tools", "intel", "community"].includes(t))
            .slice(0, 4)
            .map((tag) => (
              <span
                key={tag}
                className="shrink-0 text-[11px] font-mono text-slate-500 bg-surface-1 px-1.5 py-0.5 rounded border border-border/50"
              >
                #{tag}
              </span>
            ))}
        </div>

        {/* External link icon — only when the URL is a safe http(s) link */}
        {href && (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto shrink-0 text-slate-500 hover:text-slate-300 transition-colors"
            aria-label="Open in new tab"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
        )}
      </div>
    </article>
  );
}
