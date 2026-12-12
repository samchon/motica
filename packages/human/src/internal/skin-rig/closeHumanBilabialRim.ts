/**
 * Preserve the closed fissure when transferring a bilabial stop.
 *
 * Match opposite lips by mutual nearest lateral position at rest. A
 * classified corner is unmatched because its neighbour already has a
 * closer partner. A corner with zero side is absent from both lists.
 * Project the two carried shifts onto their equality constraint by taking
 * the mean. This is the least-squares change that retains their resting
 * clearance. The two end columns each have one vertex and need no repair.
 * Apply this before the lining follows the lips and the joint is factored out.
 *
 * @returns The same paired projection for the transferred field.
 */
export function closeHumanBilabialRim(
  positions: ArrayLike<number>,
  sides: Int8Array,
  shifts: Float64Array,
  support: Uint8Array,
  vertices: number[],
): ((field: Float64Array) => void) | undefined {
  const upper: number[] = [];
  const lower: number[] = [];
  for (let v: number = 0; v < sides.length; ++v)
    if (sides[v] !== 0) (sides[v] === 1 ? upper : lower).push(v);
  if (upper.length === 0 || lower.length === 0) return;
  function partner(v: number, opposite: number[]): number {
    const z: number = positions[3 * v + 2]!;
    let best: number = opposite[0]!;
    for (const other of opposite)
      if (Math.abs(positions[3 * other + 2]! - z) < Math.abs(positions[3 * best + 2]! - z))
        best = other;
    return best;
  }
  const moved: Set<number> = new Set(vertices);
  const pairs: number[] = [];
  for (const a of upper) {
    const b: number = partner(a, lower);
    if (partner(b, upper) !== a) continue;
    pairs.push(3 * a, 3 * b);
    for (const v of [a, b])
      if (support[v] === 0 && !moved.has(v)) vertices.push(v);
  }
  function project(field: Float64Array): void {
    for (let i: number = 0; i < pairs.length; i += 2) {
      const a: number = pairs[i]!;
      const b: number = pairs[i + 1]!;
      for (let k: number = 0; k < 3; ++k) {
        const mean: number = (field[a + k]! + field[b + k]!) / 2;
        field[a + k] = mean;
        field[b + k] = mean;
      }
    }
  }
  project(shifts);
  return project;
}
