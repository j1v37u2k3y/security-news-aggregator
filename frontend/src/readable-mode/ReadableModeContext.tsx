/**
 * Readable-mode React context.
 *
 * Owns the runtime readable-mode state: it loads the persisted value once,
 * applies `data-rm-*` attributes whenever the state changes, persists reader
 * changes, and stays in sync across tabs via the `storage` event.
 *
 * The initial, flash-free attribute application is done by the inline pre-paint
 * script in index.html (before React mounts). This provider then owns every
 * change after mount.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { applyReadableModeAttributes } from "./attributes";
import { load, save } from "./storage";
import { DEFAULT_READABLE_MODE, RM_STORAGE_KEY, type ReadableModeState } from "./types";

interface ReadableModeContextValue {
  state: ReadableModeState;
  /** Merge a partial change into the state (persisted immediately). */
  update: (partial: Partial<ReadableModeState>) => void;
  /** Restore every option to its default. */
  reset: () => void;
}

const ReadableModeContext = createContext<ReadableModeContextValue | null>(null);

export function ReadableModeProvider({ children }: { children: ReactNode }) {
  // Lazy initialiser: read storage once, at mount, not on every render.
  const [state, setState] = useState<ReadableModeState>(() => load());

  // Apply attributes on every state change (covers reader changes AND cross-tab
  // updates). Harmless re-run of what the pre-paint script already did at load.
  useEffect(() => {
    applyReadableModeAttributes(state, document.documentElement);
  }, [state]);

  // Keep multiple tabs consistent. We re-read rather than trust the event value
  // so the same validation path (storage.load) is used everywhere.
  useEffect(() => {
    function onStorage(event: StorageEvent): void {
      if (event.key === RM_STORAGE_KEY) {
        setState(load());
      }
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const update = useCallback((partial: Partial<ReadableModeState>) => {
    setState((prev) => {
      const next = { ...prev, ...partial };
      save(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    save(DEFAULT_READABLE_MODE);
    setState(DEFAULT_READABLE_MODE);
  }, []);

  const value = useMemo<ReadableModeContextValue>(
    () => ({ state, update, reset }),
    [state, update, reset]
  );

  return <ReadableModeContext.Provider value={value}>{children}</ReadableModeContext.Provider>;
}

export function useReadableMode(): ReadableModeContextValue {
  const ctx = useContext(ReadableModeContext);
  if (!ctx) {
    throw new Error("useReadableMode must be used within a ReadableModeProvider");
  }
  return ctx;
}
