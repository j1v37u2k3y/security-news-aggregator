import { useCallback, useEffect, useRef, useState } from "react";
import { describeError, fetchFeeds, fetchSources, fetchStatus, triggerRefresh } from "./api";
import { FilterBar } from "./components/FilterBar";
import { FeedGrid } from "./components/FeedGrid";
import { Header } from "./components/Header";
import { SidePanel } from "./components/SidePanel";
import type { FeedError, FeedItem, Filters, Source, Status } from "./types";
import { RECENCY_HOURS } from "./types";

const PAGE_SIZE = 60;

const DEFAULT_FILTERS: Filters = {
  category: "all",
  source_id: "all",
  recency: "all",
  search: "",
};

export default function App() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [feedError, setFeedError] = useState<FeedError | null>(null);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [sources, setSources] = useState<Source[]>([]);
  const [sourcesError, setSourcesError] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefreshInterval, setAutoRefreshInterval] = useState(0);
  const lastRefreshRef = useRef<string | null>(null);
  // Incremented per feed request so a slow, superseded response is ignored.
  const requestIdRef = useRef(0);

  const loadSourcesAndStatus = useCallback(async () => {
    const [src, st] = await Promise.allSettled([fetchSources(), fetchStatus()]);
    if (src.status === "fulfilled") {
      setSources(src.value);
      setSourcesError(null);
    } else {
      console.error("Failed to load sources:", src.reason);
      setSourcesError(describeError(src.reason));
    }
    if (st.status === "fulfilled") setStatus(st.value);
    else console.error("Failed to load status:", st.reason);
  }, []);

  /**
   * Load a page of items. `reset` replaces the list from offset 0; otherwise the
   * next page is appended. `clear` empties the list first so skeletons show.
   */
  const loadItems = useCallback(
    async (reset: boolean, clear = false) => {
      const requestId = ++requestIdRef.current;
      if (clear) {
        setItems([]);
        setTotal(0);
      }
      setIsLoading(true);
      setFeedError(null);
      try {
        const startOffset = reset ? 0 : offset;
        const resp = await fetchFeeds(filters, RECENCY_HOURS, startOffset, PAGE_SIZE);
        if (requestId !== requestIdRef.current) return;
        setTotal(resp.total);
        setItems((prev) => (reset ? resp.items : [...prev, ...resp.items]));
        setOffset(startOffset + PAGE_SIZE);
        if (resp.last_refresh && resp.last_refresh !== lastRefreshRef.current) {
          lastRefreshRef.current = resp.last_refresh;
          // Backend refreshed since we last looked: update counts + health.
          void loadSourcesAndStatus();
        }
      } catch (err) {
        if (requestId !== requestIdRef.current) return;
        console.error("Failed to load items:", err);
        setFeedError({ kind: reset ? "load" : "more", message: describeError(err) });
      } finally {
        if (requestId === requestIdRef.current) setIsLoading(false);
      }
    },
    [filters, offset, loadSourcesAndStatus]
  );

  // Keep a ref to the latest loader so effects and timers never call a stale closure.
  const loadItemsRef = useRef(loadItems);
  loadItemsRef.current = loadItems;

  // Load sources + status on mount
  useEffect(() => {
    void loadSourcesAndStatus();
  }, [loadSourcesAndStatus]);

  // Reset and reload whenever filters change
  useEffect(() => {
    void loadItemsRef.current(true, true);
  }, [filters]);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await triggerRefresh();
    } catch (err) {
      console.error("Refresh failed:", err);
      setFeedError({ kind: "refresh", message: describeError(err) });
      setIsRefreshing(false);
      return;
    }
    // After the backend refresh completes, reload front-end data.
    await Promise.all([loadItemsRef.current(true), loadSourcesAndStatus()]);
    setIsRefreshing(false);
  };

  const handleRefreshRef = useRef(handleRefresh);
  handleRefreshRef.current = handleRefresh;

  // Auto-refresh
  useEffect(() => {
    if (autoRefreshInterval <= 0) return;
    const id = setInterval(() => void handleRefreshRef.current(), autoRefreshInterval * 1000);
    return () => clearInterval(id);
  }, [autoRefreshInterval]);

  const handleSourceSelect = (id: string) => {
    setFilters((f) => ({ ...f, source_id: id }));
  };

  const handleRetry = () => {
    if (feedError?.kind === "more") void loadItems(false);
    else if (feedError?.kind === "refresh") void handleRefresh();
    else void loadItems(true, true);
  };

  const hasMore = items.length < total;

  return (
    <div className="min-h-screen bg-surface-0 text-slate-200 font-sans">
      <Header
        status={status}
        isRefreshing={isRefreshing}
        onRefresh={() => void handleRefresh()}
        autoRefreshInterval={autoRefreshInterval}
        onAutoRefreshChange={setAutoRefreshInterval}
      />

      <FilterBar
        filters={filters}
        sources={sources}
        totalCount={total}
        onChange={setFilters}
      />

      <div className="max-w-screen-2xl mx-auto px-4 py-5 flex gap-6">
        <SidePanel
          sources={sources}
          error={sourcesError}
          onRetry={() => void loadSourcesAndStatus()}
          selectedSourceId={filters.source_id}
          onSelectSource={handleSourceSelect}
        />

        <main className="flex-1 min-w-0">
          <FeedGrid
            items={items}
            isLoading={isLoading}
            hasMore={hasMore}
            error={feedError}
            onLoadMore={() => void loadItems(false)}
            onRetry={handleRetry}
          />
        </main>
      </div>
    </div>
  );
}
