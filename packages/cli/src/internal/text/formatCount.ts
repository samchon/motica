/**
 * A count followed by its noun in number agreement, as the CLI prints it:
 * `1 file`, but `0 files` and `2 files`.
 *
 * Every noun the CLI counts takes a regular plural, so the plural appends `s`
 * to the noun's last word.
 */
export function formatCount(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
