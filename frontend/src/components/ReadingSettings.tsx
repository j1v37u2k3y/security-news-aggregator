/**
 * "Reading settings" disclosure control — the reader-facing entry point to
 * readable mode. A native <button> toggles a labeled panel of opt-in options:
 * font, text size, spacing, a high-contrast reading theme, and bionic reading.
 *
 * Accessibility (WCAG 2.2): native form controls (free keyboard operation),
 * aria-expanded/aria-controls on the trigger, a labeled panel region, visible
 * focus, >=24px targets, polite live announcements, and Escape-to-close with
 * focus returned to the trigger. The panel is a disclosure, not a modal — it
 * does not trap the page.
 */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useReadableMode } from "../readable-mode/ReadableModeContext";
import type { RmFont, RmSize, RmSpacing } from "../readable-mode/types";

const FONT_OPTIONS: ReadonlyArray<{ value: RmFont; label: string }> = [
  { value: "default", label: "Site default" },
  { value: "atkinson", label: "Atkinson Hyperlegible" },
  { value: "opendyslexic", label: "OpenDyslexic" },
];

const SIZE_OPTIONS: ReadonlyArray<{ value: RmSize; label: string }> = [
  { value: 100, label: "100%" },
  { value: 112, label: "112%" },
  { value: 125, label: "125%" },
  { value: 150, label: "150%" },
];

const SPACING_OPTIONS: ReadonlyArray<{ value: RmSpacing; label: string }> = [
  { value: "normal", label: "Normal" },
  { value: "relaxed", label: "Relaxed" },
  { value: "loose", label: "Loose" },
];

interface RadioGroupProps<T extends string | number> {
  legend: string;
  name: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onSelect: (value: T) => void;
}

function RadioGroup<T extends string | number>({
  legend,
  name,
  value,
  options,
  onSelect,
}: RadioGroupProps<T>) {
  return (
    <fieldset className="border-0 p-0 m-0">
      <legend className="text-[11px] font-mono uppercase tracking-wide text-slate-400 mb-1.5">
        {legend}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const checked = opt.value === value;
          return (
            <label key={String(opt.value)} className="group relative cursor-pointer">
              <input
                type="radio"
                name={name}
                className="sr-only peer"
                checked={checked}
                onChange={() => onSelect(opt.value)}
              />
              <span
                className={`block min-h-[32px] px-2.5 py-1.5 text-xs rounded border transition-colors
                  peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sky-400
                  ${
                    checked
                      ? "bg-sky-500/20 border-sky-500/50 text-sky-100"
                      : "bg-surface-1 border-border text-slate-300 hover:border-border-bright"
                  }`}
              >
                {opt.label}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface SwitchRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onToggle: (next: boolean) => void;
}

function SwitchRow({ label, description, checked, onToggle }: SwitchRowProps) {
  const labelId = useId();
  const descId = useId();
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="flex-1">
        <span id={labelId} className="block text-xs text-slate-200">
          {label}
        </span>
        {description ? (
          <span id={descId} className="block text-[11px] text-slate-400 mt-0.5 leading-snug">
            {description}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descId : undefined}
        onClick={() => onToggle(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400
          ${checked ? "bg-sky-500/70 border-sky-400/60" : "bg-surface-1 border-border"}`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-slate-100 transition-transform ${
            checked ? "translate-x-5" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}

export function ReadingSettings() {
  const { state, update, reset } = useReadableMode();
  const [open, setOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  // Move focus into the panel when it opens.
  useEffect(() => {
    if (!open) return;
    const first = panelRef.current?.querySelector<HTMLElement>("input, button");
    first?.focus();
  }, [open]);

  // Escape closes (returning focus to the trigger); a click outside closes
  // without moving focus. The panel is a disclosure, not a modal.
  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    }
    function onPointerDown(event: PointerEvent): void {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !triggerRef.current?.contains(target)) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, close]);

  return (
    <div className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded border border-border bg-surface-1 text-slate-300 hover:text-white hover:border-border-bright transition-colors text-xs
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h10M4 18h7" />
        </svg>
        <span className="hidden sm:inline">Reading settings</span>
      </button>

      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="group"
          aria-label="Reading settings"
          className="rm-panel absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] z-50 rounded-lg border border-border bg-surface-2 shadow-xl p-4 flex flex-col gap-4"
        >
          <p className="text-[11px] text-slate-400 leading-snug">
            Opt-in reading aids. Nothing changes until you pick an option.
          </p>

          <RadioGroup
            legend="Font"
            name="rm-font"
            value={state.font}
            options={FONT_OPTIONS}
            onSelect={(font) => {
              update({ font });
              setAnnouncement(`Font: ${FONT_OPTIONS.find((o) => o.value === font)?.label ?? font}`);
            }}
          />

          <RadioGroup
            legend="Text size"
            name="rm-size"
            value={state.size}
            options={SIZE_OPTIONS}
            onSelect={(size) => {
              update({ size });
              setAnnouncement(`Text size ${size}%`);
            }}
          />

          <RadioGroup
            legend="Spacing"
            name="rm-spacing"
            value={state.spacing}
            options={SPACING_OPTIONS}
            onSelect={(spacing) => {
              update({ spacing });
              setAnnouncement(
                `Spacing: ${SPACING_OPTIONS.find((o) => o.value === spacing)?.label ?? spacing}`
              );
            }}
          />

          <SwitchRow
            label="High-contrast reading theme"
            checked={state.contrast}
            onToggle={(contrast) => {
              update({ contrast });
              setAnnouncement(`High-contrast reading theme ${contrast ? "on" : "off"}`);
            }}
          />

          <SwitchRow
            label="Bionic reading"
            description="Bolds the start of words. Evidence is mixed — try it and see."
            checked={state.bionic}
            onToggle={(bionic) => {
              update({ bionic });
              setAnnouncement(`Bionic reading ${bionic ? "on" : "off"}`);
            }}
          />

          <button
            type="button"
            onClick={() => {
              reset();
              setAnnouncement("Reading settings reset to defaults");
            }}
            className="self-start text-xs text-slate-400 hover:text-white underline underline-offset-2 min-h-[24px]
              focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 rounded"
          >
            Reset to defaults
          </button>
        </div>
      ) : null}

      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
