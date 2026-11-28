/**
 * Persist readable-mode state to localStorage under RM_STORAGE_KEY.
 *
 * localStorage access can throw (Safari private mode, storage disabled, quota),
 * so every access is wrapped in try/catch. An absent or malformed value yields
 * the defaults — a corrupt entry must never leave the reader with a broken UI.
 */
import {
  DEFAULT_READABLE_MODE,
  RM_FONT_VALUES,
  RM_SIZE_VALUES,
  RM_SPACING_VALUES,
  RM_STORAGE_KEY,
  type ReadableModeState,
  type RmFont,
  type RmSize,
  type RmSpacing,
} from "./types";

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

/**
 * Validate an untrusted parsed value field-by-field. Any field that is missing
 * or out of range falls back to its default, so a partial or tampered payload
 * still produces a valid state object.
 */
function normalize(value: unknown): ReadableModeState {
  const raw = asRecord(value);
  if (!raw) return DEFAULT_READABLE_MODE;

  const font = RM_FONT_VALUES.includes(raw.font as RmFont)
    ? (raw.font as RmFont)
    : DEFAULT_READABLE_MODE.font;
  const size = RM_SIZE_VALUES.includes(raw.size as RmSize)
    ? (raw.size as RmSize)
    : DEFAULT_READABLE_MODE.size;
  const spacing = RM_SPACING_VALUES.includes(raw.spacing as RmSpacing)
    ? (raw.spacing as RmSpacing)
    : DEFAULT_READABLE_MODE.spacing;
  const contrast = typeof raw.contrast === "boolean" ? raw.contrast : DEFAULT_READABLE_MODE.contrast;
  const bionic = typeof raw.bionic === "boolean" ? raw.bionic : DEFAULT_READABLE_MODE.bionic;

  return { font, size, spacing, contrast, bionic };
}

/** Load persisted state. Returns defaults on absent/garbage/throwing storage. */
export function load(): ReadableModeState {
  try {
    const raw = window.localStorage.getItem(RM_STORAGE_KEY);
    if (!raw) return DEFAULT_READABLE_MODE;
    return normalize(JSON.parse(raw));
  } catch {
    return DEFAULT_READABLE_MODE;
  }
}

/** Persist state. Silently no-ops if storage is unavailable. */
export function save(state: ReadableModeState): void {
  try {
    window.localStorage.setItem(RM_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable (private mode / quota / disabled): nothing to do.
  }
}
