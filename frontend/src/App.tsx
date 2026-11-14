import { useCallback, useEffect, useRef, useState } from "react";
import { fetchFeeds, fetchSources, fetchStatus, triggerRefresh } from "./api";
import { FilterBar } from "./components/FilterBar";
import { FeedGrid } from "./components/FeedGrid";
import { Header } from "./components/Header";
import { SidePanel } from "./components/SidePanel";
import type { FeedItem, Filters, Source, Status } from "./types";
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
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [sources, setSources] = useState<Source[]>([]);
  const [status, setStatus] = useState<Status | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefreshInterval, setAutoRefreshInterval] = useState(0);
  const autoRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastRefreshRef = useRef<string | null>(null);

  // Load sources + status on mount
  useEffect(() => {
    void fetchSources().then(setSources).catch(console.error);
    void fetchStatus().then(setStatus).catch(console.error);
  }, []);

  // Load feed items
  const loadItems = useCallback(
    async (reset: boolean) => {
      setIsLoading(true);
      try {
        const currentOffset = reset ? 0 : offset;
        const resp = await fetchFeeds(filters, RECENCY_HOURS, currentOffset, PAGE_SIZE);
        setTotal(resp.total);
        if (reset) {
          setItems(resp.items);
          setOffset(PAGE_SIZE);
        } else {
          setItems((prev) => [...prev, ...resp.items]);
          setOffset((o) => o + PAGE_SIZE);
        }
        if (resp.last_refresh && resp.last_refresh !== lastRefreshRef.current) {
          lastRefreshRef.current = resp.last_refresh;
          // Reload sources to refresh item counts
          void fetchSources().then(setSources).catch(console.error);
          void fetchStatus().then(setStatus).catch(console.error);
        }
      } catch (err) {
        console.error("Failed to load items:", err);
      } finally {
        setIsLoading(false);
      }
    },
    [filters, offset]
  );

  // Reset and reload whenever filters change
  useEffect(() => {
    setOffset(0);
    setItems([]);
    void (async () => {
      setIsLoading(true);
      try {
        const resp = await fetchFeeds(filters, RECENCY_HOURS, 0, PAGE_SIZE);
        setTotal(resp.total);
        setItems(resp.items);
        setOffset(PAGE_SIZE);
      } catch (err) {
        console.error("Failed to load items:", err);
      } finally {
        setIsLoading(false);
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  // Auto-refresh
  useEffect(() => {
    if (autoRefreshRef.current) {
      clearInterval(autoRefreshRef.current);
      autoRefreshRef.current = null;
    }
    if (autoRefreshInterval > 0) {
      autoRefreshRef.current = setInterval(() => {
        void handleRefresh();
      }, autoRefreshInterval * 1000);
    }
    return () => {
      if (autoRefreshRef.current) clearInterval(autoRefreshRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefreshInterval]);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await triggerRefresh();
      // After refresh completes on backend, reload front end data
      const resp = await fetchFeeds(filters, RECENCY_HOURS, 0, PAGE_SIZE);
      setTotal(resp.total);
      setItems(resp.items);
      setOffset(PAGE_SIZE);
      const [newSources, newStatus] = await Promise.all([fetchSources(), fetchStatus()]);
      setSources(newSources);
      setStatus(newStatus);
    } catch (err) {
      console.error("Refresh failed:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleFiltersChange = (newFilters: Filters) => {
    setFilters(newFilters);
  };

  const handleSourceSelect = (id: string) => {
    setFilters((f) => ({ ...f, source_id: id }));
  };

  const handleLoadMore = () => {
    void loadItems(false);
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
        onChange={handleFiltersChange}
      />

      <div className="max-w-screen-2xl mx-auto px-4 py-4 flex gap-4">
        <SidePanel
          sources={sources}
          selectedSourceId={filters.source_id}
          onSelectSource={handleSourceSelect}
        />

        <main className="flex-1 min-w-0">
          {/* Backend unavailable notice */}
          {!isLoading && items.length === 0 && !status && (
            <div className="mb-4 flex items-start gap-3 bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-4">
              <svg className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <div>
                <p className="text-yellow-300 font-medium text-sm">Backend not connected</p>
                <p className="text-yellow-400/70 text-xs mt-1">
                  Start the backend: <code className="font-mono bg-surface-2 px-1 rounded">cd backend && uvicorn main:app --reload</code>
                </p>
              </div>
            </div>
          )}

          <FeedGrid
            items={items}
            isLoading={isLoading}
            hasMore={hasMore}
            onLoadMore={handleLoadMore}
          />
        </main>
      </div>
    </div>
  );
}
