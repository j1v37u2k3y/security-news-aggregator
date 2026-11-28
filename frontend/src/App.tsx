import { useCallback, useEffect, useMemo, useState } from "react";
import { describeError, filterItems, loadFeeds, loadSources } from "./data";
import { FilterBar } from "./components/FilterBar";
import { FeedGrid } from "./components/FeedGrid";
import { Header } from "./components/Header";
import { SidePanel } from "./components/SidePanel";
import type { FeedItem, Filters, Source } from "./types";
import { RECENCY_HOURS } from "./types";

const PAGE_SIZE = 60;

const DEFAULT_FILTERS: Filters = {
  category: "all",
  source_id: "all",
  recency: "all",
  search: "",
};

export default function App() {
  const [allItems, setAllItems] = useState<FeedItem[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sourcesError, setSourcesError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Load the pre-built static JSON. Feeds and sources load independently so one
  // failing does not blank the other.
  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const [feeds, src] = await Promise.allSettled([loadFeeds(), loadSources()]);

    if (feeds.status === "fulfilled") {
      setAllItems(feeds.value.items);
      setGeneratedAt(feeds.value.generated_at);
    } else {
      console.error("Failed to load feeds:", feeds.reason);
      setLoadError(describeError(feeds.reason));
    }

    if (src.status === "fulfilled") {
      setSources(src.value);
      setSourcesError(null);
    } else {
      console.error("Failed to load sources:", src.reason);
      setSourcesError(describeError(src.reason));
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Items arrive pre-sorted; filtering preserves order, so no re-sort is needed.
  const filteredItems = useMemo(
    () => filterItems(allItems, filters, RECENCY_HOURS),
    [allItems, filters]
  );

  // Collapse back to the first page whenever the filters change.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters]);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const hasMore = visibleCount < filteredItems.length;

  const handleSourceSelect = (id: string) => {
    setFilters((f) => ({ ...f, source_id: id }));
  };

  return (
    <div className="rm-scope min-h-screen bg-surface-0 text-slate-200 font-sans">
      <Header generatedAt={generatedAt} totalItems={allItems.length} sourceCount={sources.length} />

      <FilterBar
        filters={filters}
        sources={sources}
        totalCount={filteredItems.length}
        onChange={setFilters}
      />

      <div className="max-w-screen-2xl mx-auto px-4 py-5 flex gap-6">
        <SidePanel
          sources={sources}
          error={sourcesError}
          onRetry={() => void load()}
          selectedSourceId={filters.source_id}
          onSelectSource={handleSourceSelect}
        />

        <main className="flex-1 min-w-0">
          <FeedGrid
            items={visibleItems}
            isLoading={isLoading}
            hasMore={hasMore}
            error={loadError}
            onLoadMore={() => setVisibleCount((c) => c + PAGE_SIZE)}
            onRetry={() => void load()}
          />
        </main>
      </div>
    </div>
  );
}
