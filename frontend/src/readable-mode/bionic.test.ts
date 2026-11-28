import { describe, it, expect } from "vitest";
import { bionicize, type BionicPart } from "./bionic";

/** Reconstruct the original string from parts — the lossless-ness guarantee. */
function reconstruct(parts: BionicPart[]): string {
  return parts.map((p) => p.lead + p.rest).join("");
}

describe("bionicize", () => {
  it("returns an empty array for an empty string", () => {
    expect(bionicize("")).toEqual([]);
  });

  it("bolds the leading ~40% of a word's letters", () => {
    // "security" has 8 letters → ceil(8 * 0.4) = 4 bold.
    expect(bionicize("security")).toEqual([{ lead: "secu", rest: "rity" }]);
  });

  it("bolds the whole of a single-character word", () => {
    expect(bionicize("a")).toEqual([{ lead: "a", rest: "" }]);
  });

  it("rounds up for short words (2 letters → 1 bold)", () => {
    expect(bionicize("to")).toEqual([{ lead: "t", rest: "o" }]);
  });

  it("preserves the whitespace between words as untouched tokens", () => {
    const parts = bionicize("zero day");
    expect(parts).toEqual([
      { lead: "ze", rest: "ro" },
      { lead: "", rest: " " },
      { lead: "da", rest: "y" },
    ]);
    expect(reconstruct(parts)).toBe("zero day");
  });

  it("keeps hyphenated and apostrophe words as one unit", () => {
    // "zero-day" is one 8-char token → ceil(8 * 0.4) = 4 bold.
    expect(bionicize("zero-day")).toEqual([{ lead: "zero", rest: "-day" }]);
    expect(bionicize("don't")).toEqual([{ lead: "do", rest: "n't" }]);
  });

  it("never bolds punctuation or digits", () => {
    const parts = bionicize("CVE-2026-0001!");
    // Letters "CVE" are a word; the rest ("-2026-0001!") is a non-word token.
    expect(parts).toEqual([
      { lead: "CV", rest: "E" },
      { lead: "", rest: "-2026-0001!" },
    ]);
  });

  it("is lossless: lead+rest concatenation reproduces the input", () => {
    const input = "The quick brown fox — CVE-2026-9999 — jumps.";
    expect(reconstruct(bionicize(input))).toBe(input);
  });

  it("preserves leading and trailing whitespace", () => {
    const input = "  padded  ";
    expect(reconstruct(bionicize(input))).toBe(input);
  });
});
