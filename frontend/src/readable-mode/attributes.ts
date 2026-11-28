/**
 * Translate readable-mode state into `data-rm-*` attributes on a root element
 * (`<html>` at runtime). The readable-mode CSS keys off these attributes.
 *
 * The same mapping is duplicated — deliberately and minimally — by the inline
 * pre-paint script in `index.html`, which must run before React mounts and so
 * cannot import this module. Keep the two in sync. Bionic is NOT an attribute;
 * it is applied as a text transform by `BionicText`.
 */
import type { ReadableModeState } from "./types";

/**
 * Readable mode is "active" when any option differs from its default. This is
 * what drives the `data-rm="on"` marker; the individual option attributes do
 * the actual styling.
 */
export function isReadableModeActive(state: ReadableModeState): boolean {
  return (
    state.font !== "default" ||
    state.size !== 100 ||
    state.spacing !== "normal" ||
    state.contrast ||
    state.bionic
  );
}

function setOrRemove(root: HTMLElement, name: string, value: string | null): void {
  if (value === null) {
    root.removeAttribute(name);
  } else {
    root.setAttribute(name, value);
  }
}

/** Apply (or clear) the readable-mode attributes on the given root element. */
export function applyReadableModeAttributes(state: ReadableModeState, root: HTMLElement): void {
  setOrRemove(root, "data-rm", isReadableModeActive(state) ? "on" : null);
  setOrRemove(root, "data-rm-font", state.font !== "default" ? state.font : null);
  setOrRemove(root, "data-rm-size", state.size !== 100 ? String(state.size) : null);
  setOrRemove(root, "data-rm-spacing", state.spacing !== "normal" ? state.spacing : null);
  setOrRemove(root, "data-rm-contrast", state.contrast ? "on" : null);
}
