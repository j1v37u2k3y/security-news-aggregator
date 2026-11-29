/**
 * Pure bionic-reading transform. No DOM, no React — just string → tokens, so it
 * is trivially testable and reusable.
 *
 * Bionic reading bolds the leading letters of each word to give the eye a fixed
 * anchor. The evidence for it is weak and mixed, which is why it ships strictly
 * as an opt-in, off-by-default option with a candid label.
 *
 * The text is split into tokens that, concatenated in order, reproduce the
 * input exactly — words AND the whitespace/punctuation between them. Only word
 * tokens get a non-empty `lead`; everything else passes through untouched. This
 * is what keeps the transform lossless and cleanly reversible (render the raw
 * string when bionic is off) and prevents it from mangling punctuation or
 * spacing.
 */

export interface BionicPart {
  /** Leading letters to render bold. Empty for whitespace/punctuation tokens. */
  lead: string;
  /** The remainder of the token, rendered normally. */
  rest: string;
}

/** Fraction of a word's letters to bold. */
const BIONIC_FRACTION = 0.4;

/**
 * Letters, plus apostrophes/hyphens that sit *between* letters, form one word
 * (so "don't" and "zero-day" stay single words). Non-word runs are captured
 * whole so spacing and punctuation are preserved verbatim.
 */
const TOKEN_RE = /\p{L}+(?:['’\-]\p{L}+)*|[^\p{L}]+/gu;

/** How many leading letters of a word to bold. */
function leadLength(wordLength: number): number {
  if (wordLength <= 1) return wordLength;
  return Math.ceil(wordLength * BIONIC_FRACTION);
}

function isWord(token: string): boolean {
  // The first code point being a letter is enough: the regex only produces
  // all-letter(+inner punctuation) word tokens or all-non-letter tokens.
  return /\p{L}/u.test(token.charAt(0));
}

/**
 * Split text into ordered bionic parts. Concatenating `lead + rest` across all
 * parts reproduces the original text exactly.
 */
export function bionicize(text: string): BionicPart[] {
  if (!text) return [];

  const parts: BionicPart[] = [];
  const matches = text.match(TOKEN_RE);
  if (!matches) return [{ lead: "", rest: text }];

  for (const token of matches) {
    if (isWord(token)) {
      const cut = leadLength(token.length);
      parts.push({ lead: token.slice(0, cut), rest: token.slice(cut) });
    } else {
      parts.push({ lead: "", rest: token });
    }
  }

  return parts;
}
