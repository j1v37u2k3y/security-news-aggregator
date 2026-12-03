export type View = "brief" | "feed";

const VIEWS: Array<{ value: View; label: string }> = [
  { value: "brief", label: "Threat brief" },
  { value: "feed", label: "Full feed" },
];

interface ViewTabsProps {
  view: View;
  onChange: (view: View) => void;
}

/** Switch between the triaged landing view and the full feed. Styled like the category tabs. */
export function ViewTabs({ view, onChange }: ViewTabsProps) {
  return (
    <nav aria-label="View" className="bg-surface-1 border-b border-border">
      <div className="max-w-screen-2xl mx-auto px-4 py-2">
        <div className="inline-flex items-center gap-0.5 bg-surface-2 rounded-lg p-0.5 border border-border">
          {VIEWS.map((v) => {
            const isActive = view === v.value;
            return (
              <button
                key={v.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onChange(v.value)}
                className={`px-3 py-1.5 rounded text-xs font-medium transition-all ${
                  isActive
                    ? "bg-surface-3 text-white shadow-xs"
                    : "text-slate-400 hover:text-slate-200 hover:bg-surface-3/50"
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
