import type { AutoMovieVector2Tuple } from "@automovie/interface";

/**
 * Prepare the shared tarsal envelope of the posterior recess and the shelf.
 * The frontal envelope from deriveHumanEyelidPocketLoop is one at mid-lid
 * and meets the two commissures with zero slope (ESTIMATE).
 *
 * @param loop Frontal ciliary border in millimetres.
 * @returns The tarsal fraction at a lateral coordinate in millimetres.
 */
export function prepareHumanTarsalFraction(
  loop: readonly AutoMovieVector2Tuple[],
): (z: number) => number {
  let first: number = Infinity;
  let last: number = -Infinity;
  for (const [z] of loop) {
    first = Math.min(first, z);
    last = Math.max(last, z);
  }
  const span: number = last - first;
  if (!(span > 0))
    throw new Error("eyelid host loop requires positive lateral span");
  return (z: number): number => {
    const u: number = Math.max(0, Math.min(1, (z - first) / span));
    return Math.sin(Math.PI * u) ** 2;
  };
}
