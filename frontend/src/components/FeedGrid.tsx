import type { FeedError, FeedItem } from "../types";
import { FeedCard } from "./FeedCard";

interface FeedGridProps {
  items: FeedItem[];
  isLoading: boolean;
  hasMore: boolean;
  error: FeedError | null;
  onLoadMore: () => void;
  onRetry: () => void;
}

const GRID = "grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4";

const ERROR_TITLE: Record<FeedError["kind"], string> = {
  load: "Couldn't load the feed",
  more: "Couldn't load more items",
  refresh: "Refresh failed",
};

function WarningIcon({ className }: { className: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
      />
    </svg>
  );
}

function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="px-4 py-1.5 bg-surface-3 hover:bg-surface-4 border border-border-bright text-slate-200 text-sm rounded-lg transition-colors"
    >
      Try again
    </button>
  );
}

/** Full-page error shown when there is nothing to display. */
function ErrorState({ error, onRetry }: { error: FeedError; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center py-24 text-center px-4">
      <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-4">
        <WarningIcon className="w-6 h-6 text-amber-400" />
      </div>
      <p className="text-slate-100 font-medium">{ERROR_TITLE[error.kind]}</p>
      <p className="text-slate-400 text-sm mt-1 max-w-md">{error.message}</p>
      <p className="text-slate-500 text-xs mt-3 max-w-md">
        If the backend isn&apos;t running, start it with
        <code className="block mt-1.5 font-mono whitespace-nowrap bg-surface-2 border border-border px-2 py-1 rounded text-slate-300">
          cd backend &amp;&amp; uvicorn main:app --reload
        </code>
      </p>
      <div className="mt-5">
        <RetryButton onClick={onRetry} />
      </div>
    </div>
  );
}

/** Compact error shown alongside items that are already on screen. */
function InlineError({ error, onRetry }: { error: FeedError; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-3 bg-amber-500/5 border border-amber-500/25 rounded-lg px-4 py-3"
    >
      <WarningIcon className="w-5 h-5 text-amber-400 shrink-0" />
      <div className="flex-1 min-w-0 text-sm">
        <span className="text-amber-200 font-medium">{ERROR_TITLE[error.kind]}.</span>{" "}
        <span className="text-slate-400">{error.message}</span>
      </div>
      <RetryButton onClick={onRetry} />
    </div>
  );
}

function Skeleton() {
  return (
    <div className="bg-surface-2 border border-border rounded-lg p-4 space-y-3 animate-pulse">
      <div className="flex gap-2">
        <div className="h-5 w-16 bg-surface-4 rounded-full" />
        <div className="h-5 w-24 bg-surface-4 rounded-full" />
        <div className="flex-1" />
        <div className="h-5 w-8 bg-surface-4 rounded" />
      </div>
      <div className="space-y-1.5">
        <div className="h-4 bg-surface-4 rounded w-full" />
        <div className="h-4 bg-surface-4 rounded w-4/5" />
      </div>
      <div className="space-y-1">
        <div className="h-3 bg-surface-3 rounded w-full" />
        <div className="h-3 bg-surface-3 rounded w-3/4" />
      </div>
      <div className="flex gap-2 pt-1">
        <div className="h-3 w-20 bg-surface-3 rounded" />
        <div className="h-3 w-12 bg-surface-3 rounded" />
      </div>
    </div>
  );
}

export function FeedGrid({ items, isLoading, hasMore, error, onLoadMore, onRetry }: FeedGridProps) {
  if (error && items.length === 0 && !isLoading) {
    return <ErrorState error={error} onRetry={onRetry} />;
  }

  if (isLoading && items.length === 0) {
    return (
      <div className={GRID}>
        {Array.from({ length: 9 }).map((_, i) => (
          <Skeleton key={i} />
        ))}
      </div>
    );
  }

  if (!isLoading && items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="w-12 h-12 rounded-xl bg-surface-2 border border-border flex items-center justify-center mb-4">
          <svg className="w-6 h-6 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <p className="text-slate-300 font-medium">No items found</p>
        <p className="text-slate-500 text-sm mt-1">Try adjusting your filters or refreshing the feed</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && error.kind !== "more" && <InlineError error={error} onRetry={onRetry} />}

      <div className={GRID}>
        {items.map((item) => (
          <FeedCard key={item.id} item={item} />
        ))}
        {isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={`sk-${i}`} />)}
      </div>

      {error && error.kind === "more" && <InlineError error={error} onRetry={onRetry} />}

      {hasMore && !isLoading && error?.kind !== "more" && (
        <div className="flex justify-center pt-2 pb-8">
          <button
            onClick={onLoadMore}
            className="px-6 py-2 bg-surface-2 hover:bg-surface-3 border border-border hover:border-border-bright text-slate-300 text-sm font-mono rounded-lg transition-colors"
          >
            load more
          </button>
        </div>
      )}

      {!hasMore && items.length > 0 && (
        <p className="text-center text-xs text-slate-500 font-mono pb-8">
          — {items.length} items total —
        </p>
      )}
    </div>
  );
}
