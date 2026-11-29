/**
 * Readable-mode state model.
 *
 * Readable mode is a reader-controlled, opt-in accessibility layer. Every
 * setting is off/neutral by default, so a first-time visitor sees SecFeed
 * exactly as it is without readable mode. Nothing is ever forced on.
 */

/** localStorage key. Namespaced with a version so the schema can evolve. */
export const RM_STORAGE_KEY = "rm:v1";

/** Dyslexia-friendly font choice. "default" leaves the site font untouched. */
export type RmFont = "default" | "atkinson" | "opendyslexic";

/** Text-size step, expressed as a whole-number percentage of the base size. */
export type RmSize = 100 | 112 | 125 | 150;

/** Spacing step. Bundles line/letter/word spacing + paragraph gap together. */
export type RmSpacing = "normal" | "relaxed" | "loose";

export interface ReadableModeState {
  /** The dyslexia-friendly font to apply to the reading region. */
  font: RmFont;
  /** Text-size multiplier (percent). */
  size: RmSize;
  /** Line/letter/word spacing step. */
  spacing: RmSpacing;
  /** High-contrast reading theme (dark text on a warm off-white surface). */
  contrast: boolean;
  /** Bionic reading — bold the start of each prose word. Off by default. */
  bionic: boolean;
}

/** Every option off/neutral: readable mode is effectively inactive. */
export const DEFAULT_READABLE_MODE: ReadableModeState = {
  font: "default",
  size: 100,
  spacing: "normal",
  contrast: false,
  bionic: false,
};

export const RM_FONT_VALUES: readonly RmFont[] = ["default", "atkinson", "opendyslexic"];
export const RM_SIZE_VALUES: readonly RmSize[] = [100, 112, 125, 150];
export const RM_SPACING_VALUES: readonly RmSpacing[] = ["normal", "relaxed", "loose"];
