import type { Source } from "../types";
import { CATEGORY_META } from "../types";

interface SidePanelProps {
  sources: Source[];
  error: string | null;
  onRetry: () => void;
  selectedSourceId: string;
  onSelectSource: (id: string) => void;
}

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Tooltip text explaining a source's health. */
function healthTitle(s: Source): string {
  switch (s.health) {
    case "error": {
      const since = s.last_success ? ` Last worked ${formatWhen(s.last_success)}.` : " Hasn't worked since startup.";
      return `${s.name}: last fetch failed — ${s.error ?? "unknown error"}.${since}`;
    }
    case "empty":
      return `${s.name}: fetched fine but returned no items.`;
    case "pending":
      return `${s.name}: not fetched yet.`;
    default:
      if (s.undated_count > 0 && s.undated_count === s.item_count) {
        return `${s.name}: ${s.item_count} items, none with a publish date (listed after dated items).`;
      }
      return `${s.name}: ${s.item_count} items.`;
  }
}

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

/** Right-hand indicator: item count when healthy, a warning when the fetch failed. */
function SourceIndicator({ source, selected }: { source: Source; selected: boolean }) {
  if (source.health === "error") {
    return (
      <span className="flex items-center gap-1 shrink-0 ml-1 text-amber-400">
        <WarningIcon className="w-3.5 h-3.5" />
        <span className="sr-only">fetch failed</span>
      </span>
    );
  }
  if (source.health === "pending") return null;
  return (
    <span
      className={`text-[11px] font-mono shrink-0 ml-1 tabular-nums ${
        source.item_count === 0 ? "text-slate-600" : selected ? "text-slate-300" : "text-slate-500 group-hover:text-slate-400"
      }`}
    >
      {source.item_count}
    </span>
  );
}

export function SidePanel({ sources, error, onRetry, selectedSourceId, onSelectSource }: SidePanelProps) {
  const byCategory = sources.reduce<Record<string, Source[]>>((acc, s) => {
    if (!acc[s.category]) acc[s.category] = [];
    acc[s.category].push(s);
    return acc;
  }, {});

  const categoryOrder = ["news", "exploits", "tools", "intel", "community"] as const;
  const failing = sources.filter((s) => s.health === "error");
  const fetched = sources.filter((s) => s.health !== "pending");

  return (
    <aside className="w-60 shrink-0 hidden lg:block">
      <div className="sticky top-[57px] space-y-5 pt-1 max-h-[calc(100vh-57px)] overflow-y-auto pb-8">
        {/* All sources option */}
        <button
          onClick={() => onSelectSource("all")}
          className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            selectedSourceId === "all"
              ? "bg-surface-3 text-white"
              : "text-slate-300 hover:text-white hover:bg-surface-2"
          }`}
        >
          All sources
        </button>

        {/* Feed health summary */}
        {error ? (
          <div role="alert" className="mx-1 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2.5 text-xs">
            <p className="text-amber-200 font-medium">Couldn&apos;t load sources</p>
            <p className="text-slate-400 mt-0.5">{error}</p>
            <button onClick={onRetry} className="mt-2 text-amber-300 hover:text-amber-100 underline underline-offset-2">
              Try again
            </button>
          </div>
        ) : fetched.length > 0 ? (
          <div
            className={`mx-1 rounded-lg border px-3 py-2 text-xs flex items-center gap-2 ${
              failing.length > 0
                ? "border-amber-500/25 bg-amber-500/5 text-amber-200"
                : "border-emerald-500/20 bg-emerald-500/5 text-emerald-300"
            }`}
            title={failing.length > 0 ? `Failing: ${failing.map((s) => s.name).join(", ")}` : undefined}
          >
            {failing.length > 0 ? (
              <>
                <WarningIcon className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {failing.length} of {sources.length} feeds failing
                </span>
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                <span>All {sources.length} feeds healthy</span>
              </>
            )}
          </div>
        ) : null}

        {categoryOrder.map((cat) => {
          const catSources = byCategory[cat] ?? [];
          if (catSources.length === 0) return null;
          const meta = CATEGORY_META[cat];
          return (
            <div key={cat}>
              <div className={`text-[11px] font-mono font-medium uppercase tracking-widest px-3 mb-1.5 ${meta.color}`}>
                {meta.label}
              </div>
              <div className="space-y-0.5">
                {catSources.map((s) => {
                  const selected = selectedSourceId === s.id;
                  const broken = s.health === "error";
                  const allUndated = s.health === "ok" && s.undated_count > 0 && s.undated_count === s.item_count;
                  return (
                    <button
                      key={s.id}
                      onClick={() => onSelectSource(s.id)}
                      title={healthTitle(s)}
                      className={`w-full text-left px-3 py-1.5 rounded text-[13px] transition-colors flex items-center justify-between group ${
                        selected
                          ? "bg-surface-3 text-white"
                          : broken
                            ? "text-slate-500 hover:text-slate-300 hover:bg-surface-2"
                            : "text-slate-400 hover:text-slate-100 hover:bg-surface-2"
                      }`}
                    >
                      <span className="min-w-0 flex flex-col">
                        <span className="truncate">{s.name}</span>
                        {broken && (
                          <span className="text-[11px] text-amber-400/80 truncate">{s.error ?? "fetch failed"}</span>
                        )}
                        {allUndated && <span className="text-[11px] text-slate-600 truncate">no publish dates</span>}
                      </span>
                      <SourceIndicator source={s} selected={selected} />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
