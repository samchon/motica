/**
 * An expression or channel weight clamped to `[0, 1]`.
 */
export function clampExpressionWeight(value: number): number {
  return Math.max(0, Math.min(1, value));
}
