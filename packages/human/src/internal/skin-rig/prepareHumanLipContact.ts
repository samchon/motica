import type { IAutoMovieHumanOralAnatomy } from "@automovie/interface";

import { humanMouthContactAt } from "../head/mouth/humanMouthContactAt";

/**
 * Read the height of the cut between the lips, in millimetres at lateral
 * position z in millimetres. The cut follows the realized host surface.
 * Its departure from the construction curve can exceed the spacing of
 * successive rows on the outer lip. Classifying those rows against the
 * construction curve then stretches intact skin across the opening.
 *
 * Intersect both polygonal rims with the sagittal plane at z and bisect
 * their gap. A rim ends at its last sample toward each commissure. A
 * surface without a cut keeps the construction line for face binding.
 */
export function prepareHumanLipContact(
  positions: ArrayLike<number>,
  sides: Int8Array,
  mouth: IAutoMovieHumanOralAnatomy,
): (z: number) => number {
  const upper: number[] = [];
  const lower: number[] = [];
  for (let v: number = 0; v < sides.length; ++v) {
    if (sides[v] === 1) upper.push(v);
    else if (sides[v] === -1) lower.push(v);
  }
  if (!upper.length || !lower.length)
    return (z: number): number => humanMouthContactAt(mouth, z);
  const lateral = (v: number): number => 1000 * positions[3 * v + 2]!;
  const height = (v: number): number => 1000 * positions[3 * v + 1]!;
  for (const rim of [upper, lower])
    rim.sort((a: number, b: number): number => lateral(a) - lateral(b));
  function read(rim: number[], z: number): number {
    let lo: number = 0;
    let hi: number = rim.length - 1;
    if (z <= lateral(rim[lo]!)) return height(rim[lo]!);
    if (z >= lateral(rim[hi]!)) return height(rim[hi]!);
    while (hi - lo > 1) {
      const mid: number = (lo + hi) >>> 1;
      if (lateral(rim[mid]!) <= z) lo = mid;
      else hi = mid;
    }
    const a: number = rim[lo]!;
    const b: number = rim[hi]!;
    const t: number = (z - lateral(a)) / (lateral(b) - lateral(a));
    return (1 - t) * height(a) + t * height(b);
  }
  return (z: number): number => (read(upper, z) + read(lower, z)) / 2;
}
