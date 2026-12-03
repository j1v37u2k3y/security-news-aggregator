/**
 * Title clean-up for display. Feed titles are assembled upstream from vendor +
 * product fields, which often repeat a word ("TYPO3 TYPO3 CMS",
 * "WordPress WordPress Core"). Collapse immediately repeated words
 * (case-insensitive) and squeeze runs of whitespace.
 */
export function cleanTitle(title: string): string {
  const words = title.trim().split(/\s+/);
  const kept = words.filter(
    (word, i) => i === 0 || word.toLowerCase() !== words[i - 1].toLowerCase()
  );
  return kept.join(" ");
}
