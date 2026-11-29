import { useEffect, useState } from "react";
import { ReadingSettings } from "./ReadingSettings";

interface HeaderProps {
  /** When the static build last fetched the feeds (ISO 8601 UTC), or null. */
  generatedAt: string | null;
  totalItems: number;
  sourceCount: number;
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "never";
  const diff = Date.now() - new Date(iso).getTime();
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return `${secs}s ago`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

export function Header({ generatedAt, totalItems, sourceCount }: HeaderProps) {
  // Re-render periodically so the relative "updated" time stays current.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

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
          <span>updated {formatRelativeTime(generatedAt)}</span>
        </div>

        {/* Reader-controlled accessibility settings — visible on all breakpoints. */}
        <ReadingSettings />
      </div>
    </header>
  );
}
