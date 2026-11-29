import type { Category, Filters, RecencyOption, Source } from "../types";
import { CATEGORY_META } from "../types";

interface FilterBarProps {
  filters: Filters;
  sources: Source[];
  totalCount: number;
  onChange: (filters: Filters) => void;
}

const CATEGORIES: Array<{ value: Category | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "news", label: "News" },
  { value: "exploits", label: "Exploits" },
  { value: "tools", label: "Tools" },
  { value: "intel", label: "Intel" },
  { value: "community", label: "Community" },
];

const RECENCY_OPTIONS: Array<{ value: RecencyOption; label: string }> = [
  { value: "all", label: "All time" },
  { value: "1h", label: "1 hour" },
  { value: "6h", label: "6 hours" },
  { value: "24h", label: "24 hours" },
  { value: "48h", label: "48 hours" },
  { value: "7d", label: "7 days" },
];

export function FilterBar({ filters, sources, totalCount, onChange }: FilterBarProps) {
  const set = (partial: Partial<Filters>) => onChange({ ...filters, ...partial });

  const activeSources =
    filters.category === "all"
      ? sources
      : sources.filter((s) => s.category === filters.category);

  return (
    <div className="bg-surface-1 border-b border-border">
      <div className="max-w-screen-2xl mx-auto px-4 py-3 space-y-3">
        {/* Row 1: Category tabs + search */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Category tabs */}
          <div className="flex items-center gap-0.5 bg-surface-2 rounded-lg p-0.5 border border-border">
            {CATEGORIES.map((cat) => {
              const isActive = filters.category === cat.value;
              const meta = cat.value !== "all" ? CATEGORY_META[cat.value as Category] : null;
              return (
                <button
                  key={cat.value}
                  onClick={() => set({ category: cat.value, source_id: "all" })}
                  className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-all ${
                    isActive
                      ? "bg-surface-3 text-white shadow-xs"
                      : "text-slate-400 hover:text-slate-200 hover:bg-surface-3/50"
                  }`}
                >
                  {meta && isActive && (
                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
                  )}
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <svg
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                aria-label="Search"
                placeholder="Search titles, CVEs, keywords…"
                value={filters.search}
                onChange={(e) => set({ search: e.target.value })}
                className="w-full bg-surface-2 border border-border focus:border-border-bright rounded-lg pl-8 pr-3 py-1.5 text-sm text-slate-200 placeholder-slate-500 focus:outline-hidden transition-colors"
              />
              {filters.search && (
                <button
                  onClick={() => set({ search: "" })}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Source + recency + count */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Source filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-mono">source</span>
            <select
              value={filters.source_id}
              onChange={(e) => set({ source_id: e.target.value })}
              className="bg-surface-2 border border-border text-slate-300 text-xs font-mono rounded-lg px-2 py-1.5 focus:outline-hidden focus:border-border-bright max-w-[200px]"
            >
              <option value="all">All sources</option>
              {activeSources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.health === "error" ? `⚠ ${s.name} (failing)` : `${s.name} (${s.item_count})`}
                </option>
              ))}
            </select>
          </div>

          {/* Recency filter */}
          <div className="flex items-center gap-2 min-w-0 max-w-full">
            <span className="text-xs text-slate-500 font-mono">recency</span>
            <div className="flex items-center gap-0.5 bg-surface-2 rounded-lg p-0.5 border border-border overflow-x-auto">
              {RECENCY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => set({ recency: opt.value })}
                  className={`px-2.5 py-1 rounded text-xs font-mono whitespace-nowrap transition-all ${
                    filters.recency === opt.value
                      ? "bg-surface-3 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1" />

          {/* Result count */}
          <span className="text-xs text-slate-500 font-mono">
            {totalCount.toLocaleString()} items
          </span>

          {/* Active filters indicator */}
          {(filters.category !== "all" ||
            filters.source_id !== "all" ||
            filters.recency !== "all" ||
            filters.search) && (
            <button
              onClick={() =>
                onChange({ category: "all", source_id: "all", recency: "all", search: "" })
              }
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 font-mono transition-colors"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              clear filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
