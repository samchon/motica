/**
 * A seated shift's slide over `by` metres, seconds: `0.6 + |by|`
 * (provisional), the same for either direction.
 */
export function slideSeconds(by: number): number {
  return 0.6 + Math.abs(by);
}
