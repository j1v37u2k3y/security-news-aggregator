import type { Source } from "../types";
import { CATEGORY_META } from "../types";

interface SidePanelProps {
  sources: Source[];
  selectedSourceId: string;
  onSelectSource: (id: string) => void;
}

export function SidePanel({ sources, selectedSourceId, onSelectSource }: SidePanelProps) {
  const byCategory = sources.reduce<Record<string, Source[]>>((acc, s) => {
    if (!acc[s.category]) acc[s.category] = [];
    acc[s.category].push(s);
    return acc;
  }, {});

  const categoryOrder = ["news", "exploits", "tools", "intel", "community"] as const;

  return (
    <aside className="w-56 shrink-0 hidden lg:block">
      <div className="sticky top-[57px] space-y-4 pt-4 max-h-[calc(100vh-57px)] overflow-y-auto pb-8">
        {/* All sources option */}
        <button
          onClick={() => onSelectSource("all")}
          className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            selectedSourceId === "all"
              ? "bg-surface-3 text-white"
              : "text-slate-400 hover:text-slate-200 hover:bg-surface-2"
          }`}
        >
          All sources
        </button>

        {categoryOrder.map((cat) => {
          const catSources = byCategory[cat] ?? [];
          if (catSources.length === 0) return null;
          const meta = CATEGORY_META[cat];
          return (
            <div key={cat}>
              <div className={`text-[10px] font-mono font-medium uppercase tracking-widest px-3 mb-1 ${meta.color}`}>
                {meta.label}
              </div>
              <div className="space-y-0.5">
                {catSources.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => onSelectSource(s.id)}
                    className={`w-full text-left px-3 py-1.5 rounded text-xs transition-colors flex items-center justify-between group ${
                      selectedSourceId === s.id
                        ? "bg-surface-3 text-white"
                        : "text-slate-500 hover:text-slate-300 hover:bg-surface-2"
                    }`}
                  >
                    <span className="truncate">{s.name}</span>
                    {s.item_count > 0 && (
                      <span
                        className={`text-[10px] font-mono shrink-0 ml-1 ${
                          selectedSourceId === s.id ? "text-slate-400" : "text-slate-600 group-hover:text-slate-500"
                        }`}
                      >
                        {s.item_count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
