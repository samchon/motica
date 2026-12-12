import { clampExpressionWeight } from "./clampExpressionWeight";

/**
 * Raise a channel to the clamped weight, keeping a larger weight it already
 * holds.
 */
export function raiseExpressionWeight(
  weights: Map<string, number>,
  name: string,
  weight: number,
): void {
  weights.set(
    name,
    Math.max(weights.get(name) ?? 0, clampExpressionWeight(weight)),
  );
}
