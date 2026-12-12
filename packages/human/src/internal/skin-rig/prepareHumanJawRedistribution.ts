/**
 * Share the existing head and jaw mass without borrowing from the neck.
 *
 * Like splitHumanFaceUnitJaw, retain every unrelated influence. If adding
 * the second bone would need a fifth slot, keep the original split.
 *
 * @param head Head palette index.
 * @param jaw Jaw palette index.
 * @param indices Four palette entries per vertex, rewritten in place.
 * @param weights Their weights, rewritten in place.
 * @returns The writer, reporting the stored jaw weight for inverse skinning.
 */
export function prepareHumanJawRedistribution(
  head: number,
  jaw: number,
  indices: number[],
  weights: number[],
): (vertex: number, share: number) => number {
  return (vertex: number, share: number): number => {
    let fixed: number = -1;
    let moving: number = -1;
    let empty: number = -1;
    let merged: boolean = false;
    const start: number = 4 * vertex;
    for (let k: number = start; k < start + 4; ++k) {
      if (weights[k] === 0) {
        if (empty < 0) empty = k;
        continue;
      }
      const bone: number = indices[k]!;
      if (bone !== head && bone !== jaw) continue;
      const slot: number = bone === head ? fixed : moving;
      if (slot >= 0) {
        // A padded primary slot may carry the normalization remainder.
        weights[slot]! += weights[k]!;
        merged = true;
        weights[k] = 0;
        if (empty < 0) empty = k;
      } else if (bone === head) fixed = k;
      else moving = k;
    }
    const prior: number = moving < 0 ? 0 : weights[moving]!;
    const total: number = prior + (fixed < 0 ? 0 : weights[fixed]!);
    const value: number = Math.max(0, Math.min(share, total));
    if (value !== prior) {
      if (fixed < 0) fixed = empty;
      if (moving < 0) moving = empty;
      if (fixed < 0 || moving < 0) return prior;
      const first: number = Math.min(fixed, moving);
      const last: number = Math.max(fixed, moving);
      const remaining: number = total - value;
      const heavy: boolean = value > remaining;
      indices[first] = heavy ? jaw : head;
      indices[last] = heavy ? head : jaw;
      weights[first] = heavy ? value : remaining;
      weights[last] = heavy ? remaining : value;
    } else if (!merged) return prior;
    // Keep the four influences in descending order, including the neck.
    for (let k: number = start + 1; k < start + 4; ++k) {
      const weight: number = weights[k]!;
      if (weight <= weights[k - 1]!) continue;
      const bone: number = indices[k]!;
      let j: number = k;
      do {
        weights[j] = weights[j - 1]!;
        indices[j] = indices[j - 1]!;
        --j;
      } while (j > start && weight > weights[j - 1]!);
      weights[j] = weight;
      indices[j] = bone;
    }
    return value;
  };
}
