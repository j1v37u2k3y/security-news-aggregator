import { useEffect, useState } from "react";
import type { Status } from "../types";

interface HeaderProps {
  status: Status | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  autoRefreshInterval: number; // seconds, 0 = off
  onAutoRefreshChange: (seconds: number) => void;
}

const INTERVAL_OPTIONS = [
  { label: "Off", value: 0 },
  { label: "30s", value: 30 },
  { label: "1m", value: 60 },
  { label: "5m", value: 300 },
  { label: "15m", value: 900 },
];

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "never";
  const diff = Date.now() - new Date(iso).getTime();
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return `${secs}s ago`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  return `${Math.floor(secs / 3600)}h ago`;
}

export function Header({
  status,
  isRefreshing,
  onRefresh,
  autoRefreshInterval,
  onAutoRefreshChange,
}: HeaderProps) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 5000);
    return () => clearInterval(id);
  }, []);

  // suppress unused warning — tick is used to re-render the relative time
  void tick;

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
        {status && (
          <div className="hidden md:flex items-center gap-3 text-xs text-slate-400 font-mono">
            <span className="flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isRefreshing ? "bg-yellow-400 animate-pulse" : "bg-emerald-400"
                }`}
              />
              {status.total_items.toLocaleString()} items
            </span>
            <span className="text-slate-600">·</span>
            <span>{status.source_count} sources</span>
            <span className="text-slate-600">·</span>
            <span>refreshed {formatRelativeTime(status.last_refresh)}</span>
          </div>
        )}

        {/* Auto-refresh selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500 font-mono hidden sm:inline">auto</span>
          <select
            value={autoRefreshInterval}
            onChange={(e) => onAutoRefreshChange(Number(e.target.value))}
            className="bg-surface-2 border border-border text-slate-300 text-xs font-mono rounded px-2 py-1 focus:outline-none focus:border-border-bright"
          >
            {INTERVAL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Refresh button */}
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-2 hover:bg-surface-3 border border-border hover:border-border-bright text-slate-300 text-xs font-mono rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <svg
            className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          {isRefreshing ? "refreshing…" : "refresh"}
        </button>
      </div>
    </header>
  );
}
