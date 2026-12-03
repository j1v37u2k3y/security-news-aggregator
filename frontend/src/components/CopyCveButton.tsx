import { useEffect, useState } from "react";

type CopyState = "idle" | "copied" | "failed";

/** How long the "copied" / "copy failed" confirmation stays visible. */
const FEEDBACK_MS = 1500;

/** CVE id chip that copies the id to the clipboard on click. */
export function CopyCveButton({ cveId }: { cveId: string }) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const id = setTimeout(() => setState("idle"), FEEDBACK_MS);
    return () => clearTimeout(id);
  }, [state]);

  const copy = async () => {
    try {
      // navigator.clipboard is undefined outside secure contexts.
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(cveId);
      setState("copied");
    } catch (err) {
      console.warn("Couldn't copy CVE id:", err);
      setState("failed");
    }
  };

  const label = state === "copied" ? "copied" : state === "failed" ? "copy failed" : cveId;

  return (
    <button
      type="button"
      onClick={() => void copy()}
      title={`Copy ${cveId}`}
      aria-label={`Copy ${cveId} to clipboard`}
      className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-slate-200 bg-surface-1 px-1.5 py-0.5 rounded border border-border hover:border-border-bright transition-colors"
    >
      <span aria-live="polite">{label}</span>
      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
        />
      </svg>
    </button>
  );
}
