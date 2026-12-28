import { describeUpdateTime, useNow } from "../time";
import { ReadingSettings } from "./ReadingSettings";

interface HeaderProps {
  /** When the static build last fetched the feeds (ISO 8601 UTC), or null. */
  generatedAt: string | null;
  totalItems: number;
  sourceCount: number;
}

export function Header({ generatedAt, totalItems, sourceCount }: HeaderProps) {
  const updated = describeUpdateTime(generatedAt, useNow());
  // "never" is only true before any data has loaded.
  const updatedText = updated
    ? `updated ${updated.relative}`
    : totalItems > 0
      ? "update time unknown"
      : "updated never";

  return (
    <header className="sticky top-0 z-50 bg-surface-0/95 backdrop-blur border-b border-border">
      <div className="max-w-screen-2xl mx-auto px-4 h-14 flex items-center gap-4">
        {/* Logo */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-7 h-7 rounded bg-red-500/20 border border-red-500/30 flex items-center justify-center">
            <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>
          <span className="font-mono font-medium text-white text-sm tracking-tight">
            SecFeed
          </span>
          <span className="text-slate-600 text-xs font-mono hidden sm:inline">
            // security news aggregator
          </span>
        </div>

        <div className="flex-1" />

        {/* Status pills */}
        <div className="hidden md:flex items-center gap-3 text-xs text-slate-400 font-mono">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            {totalItems.toLocaleString()} items
          </span>
          <span className="text-slate-600">·</span>
          <span>{sourceCount} sources</span>
          <span className="text-slate-600">·</span>
          <span>{updatedText}</span>
        </div>

        {/* Reader-controlled accessibility settings — visible on all breakpoints. */}
        <ReadingSettings />
      </div>
    </header>
  );
}
