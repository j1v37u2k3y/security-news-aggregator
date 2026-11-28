import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { load, save } from "./storage";
import { DEFAULT_READABLE_MODE, RM_STORAGE_KEY, type ReadableModeState } from "./types";

describe("readable-mode storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("load", () => {
    it("returns defaults when the key is absent", () => {
      expect(load()).toEqual(DEFAULT_READABLE_MODE);
    });

    it("returns defaults when the stored value is not valid JSON", () => {
      window.localStorage.setItem(RM_STORAGE_KEY, "{not json");
      expect(load()).toEqual(DEFAULT_READABLE_MODE);
    });

    it("returns defaults when the stored value is not an object", () => {
      window.localStorage.setItem(RM_STORAGE_KEY, '"a string"');
      expect(load()).toEqual(DEFAULT_READABLE_MODE);
    });

    it("round-trips a fully valid state", () => {
      const state: ReadableModeState = {
        font: "atkinson",
        size: 125,
        spacing: "relaxed",
        contrast: true,
        bionic: false,
      };
      save(state);
      expect(load()).toEqual(state);
    });

    it("falls back per-field for out-of-range or wrong-typed values", () => {
      window.localStorage.setItem(
        RM_STORAGE_KEY,
        JSON.stringify({ font: "comic-sans", size: 999, spacing: 7, contrast: "yes", bionic: 1 })
      );
      // Every invalid field falls back to its default.
      expect(load()).toEqual(DEFAULT_READABLE_MODE);
    });

    it("keeps valid fields and defaults only the invalid ones", () => {
      window.localStorage.setItem(
        RM_STORAGE_KEY,
        JSON.stringify({ font: "opendyslexic", size: "big", spacing: "loose", bionic: true })
      );
      expect(load()).toEqual({
        font: "opendyslexic",
        size: 100, // "big" is invalid → default
        spacing: "loose",
        contrast: false, // missing → default
        bionic: true,
      });
    });

    it("returns defaults when localStorage.getItem throws", () => {
      vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
        throw new Error("storage disabled");
      });
      expect(load()).toEqual(DEFAULT_READABLE_MODE);
    });
  });

  describe("save", () => {
    it("persists state as JSON under the versioned key", () => {
      save({ font: "atkinson", size: 150, spacing: "loose", contrast: true, bionic: true });
      const raw = window.localStorage.getItem(RM_STORAGE_KEY);
      expect(raw).not.toBeNull();
      expect(JSON.parse(raw as string)).toEqual({
        font: "atkinson",
        size: 150,
        spacing: "loose",
        contrast: true,
        bionic: true,
      });
    });

    it("does not throw when localStorage.setItem throws", () => {
      vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
        throw new Error("quota exceeded");
      });
      expect(() => save(DEFAULT_READABLE_MODE)).not.toThrow();
    });
  });
});
