import type { AutoMovieSkinJoint } from "@automovie/interface";

/**
 * Project nonnegative joint scores into four slots before packing.
 *
 * Derived from Martins and Astudillo (2016), sparsemax, Proposition 1.
 * For the fifth score t and S = sum(max(w - t, 0)), the projection of
 * w/S onto the probability simplex has threshold t/S. Subtract t here
 * and let truncateAndNormalizeWeights normalize the surviving scores.
 * When five maxima tie, S vanishes. Keep the scores for the packer's
 * deterministic, mirror-aware selection (docs/sources/sparsemax.md).
 *
 * @param weights Accumulated joint scores, updated in place.
 * @param largest Five entries reused across all vertices in a batch.
 */
export function projectHumanSkinWeights(
  weights: Map<AutoMovieSkinJoint, number>,
  largest: Float64Array,
): void {
  if (weights.size <= 4) return;
  largest.fill(0);
  for (const weight of weights.values()) {
    if (weight <= largest[4]!) continue;
    let at: number = 4;
    while (at > 0 && largest[at - 1]! < weight) {
      largest[at] = largest[at - 1]!;
      --at;
    }
    largest[at] = weight;
  }
  const cutoff: number = largest[4]!;
  const spread: number = largest[0]! - cutoff;
  // Keep the largest excess at one even if every score nearly ties.
  if (cutoff > 0 && spread > 0)
    for (const [joint, weight] of weights)
      if (weight > cutoff) weights.set(joint, (weight - cutoff) / spread);
      else weights.delete(joint);
}
