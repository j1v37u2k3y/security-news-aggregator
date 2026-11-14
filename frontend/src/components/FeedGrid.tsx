import type { FeedItem } from "../types";
import { FeedCard } from "./FeedCard";

interface FeedGridProps {
  items: FeedItem[];
  isLoading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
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

export function FeedGrid({ items, isLoading, hasMore, onLoadMore }: FeedGridProps) {
  if (isLoading && items.length === 0) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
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
        <p className="text-slate-400 font-medium">No items found</p>
        <p className="text-slate-600 text-sm mt-1">Try adjusting your filters or refreshing the feed</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {items.map((item) => (
          <FeedCard key={item.id} item={item} />
        ))}
        {isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={`sk-${i}`} />)}
      </div>

      {hasMore && !isLoading && (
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
        <p className="text-center text-xs text-slate-600 font-mono pb-8">
          — {items.length} items total —
        </p>
      )}
    </div>
  );
}
