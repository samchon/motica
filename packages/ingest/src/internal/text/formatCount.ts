/**
 * A count followed by its noun in number agreement, as a refusal prints it:
 * `1 byte`, but `0 bytes` and `2 bytes`.
 *
 * Every noun ingest counts takes a regular plural, so the plural appends `s` to
 * the noun's last word.
 */
export function formatCount(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
