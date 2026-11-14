import type { FeedItem } from "../types";
import { CATEGORY_META } from "../types";

interface FeedCardProps {
  item: FeedItem;
}

function formatAge(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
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
    <span className={`px-1.5 py-0.5 text-[10px] font-mono font-medium uppercase rounded border ${cls}`}>
      {severity}
    </span>
  );
}

export function FeedCard({ item }: FeedCardProps) {
  const meta = CATEGORY_META[item.category];
  const age = formatAge(item.published_at);

  return (
    <article className="group relative bg-surface-2 border border-border hover:border-border-bright rounded-lg p-4 transition-all hover:bg-surface-3 flex flex-col gap-3">
      {/* Actively exploited accent */}
      {item.is_actively_exploited && (
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-red-500 to-orange-500 rounded-t-lg" />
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
        {item.cve_id && (
          <span className="text-[11px] font-mono text-slate-400 bg-surface-1 px-1.5 py-0.5 rounded border border-border">
            {item.cve_id}
          </span>
        )}

        <div className="flex-1" />

        {/* Time */}
        <time
          dateTime={item.published_at}
          title={formatDate(item.published_at)}
          className="text-[11px] font-mono text-slate-500 shrink-0"
        >
          {age}
        </time>
      </div>

      {/* Title */}
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className="block group-hover:text-white text-slate-100 font-medium leading-snug line-clamp-2 transition-colors"
      >
        {item.title}
      </a>

      {/* Summary */}
      {item.summary && (
        <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">{item.summary}</p>
      )}

      {/* Required action (CISA KEV) */}
      {item.required_action && (
        <div className="text-xs text-orange-300/80 bg-orange-500/5 border border-orange-500/10 rounded px-2.5 py-1.5">
          <span className="font-mono text-orange-400 font-medium">Action required: </span>
          {item.required_action}
        </div>
      )}

      {/* Footer: source + tags */}
      <div className="flex items-center gap-2 flex-wrap mt-auto pt-1">
        <span className="text-[11px] font-mono text-slate-500">{item.source}</span>

        {item.tags
          .filter((t) => !["news", "exploits", "tools", "intel", "community"].includes(t))
          .slice(0, 4)
          .map((tag) => (
            <span
              key={tag}
              className="text-[10px] font-mono text-slate-600 bg-surface-1 px-1.5 py-0.5 rounded border border-border/50"
            >
              #{tag}
            </span>
          ))}

        {/* External link icon */}
        <div className="flex-1" />
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-600 hover:text-slate-400 transition-colors"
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
      </div>
    </article>
  );
}
