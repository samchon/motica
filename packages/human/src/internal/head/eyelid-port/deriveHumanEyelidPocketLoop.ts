import type { AutoMovieVector2Tuple } from "@automovie/interface";

import type { IHumanEyelidMarginShelfParams } from "./IHumanEyelidMarginShelfParams";

/**
 * Derive the frontal conjunctival-fornix rail outline on the orbital pocket
 * from a closed counter-clockwise ciliary host loop and anatomical tarsal
 * margin shelf parameters.
 *
 * Mathematical and anatomical basis:
 * - Each vertex `P_k = [lateralMm, verticalMm]` offsets along the unit outward
 *   normal of its two incident edges (counter-clockwise loop => right-hand
 *   edge normal `[dy, -dz]`, normalized).
 * - Offset magnitude transitions smoothly from `canthalRecessMm` at both
 *   medial and lateral commissures to `upperRecessMm` / `lowerRecessMm` at
 *   mid-lid via the C-infinity envelope `sin^2(pi * (z - zMin) / (zMax - zMin))`,
 *   matching the anatomical taper of the superior and inferior tarsal plates
 *   into the medial and lateral canthal tendons (`ESTIMATE`).
 */
export function deriveHumanEyelidPocketLoop(
  hostLoop: readonly AutoMovieVector2Tuple[],
  shelf: IHumanEyelidMarginShelfParams,
  tarsal: (z: number) => number,
): AutoMovieVector2Tuple[] {
  if (hostLoop.length < 4)
    throw new Error("eyelid pocket derivation requires a closed loop of at least four points");
  if (
    shelf.upperRecessMm < 0 ||
    shelf.lowerRecessMm < 0 ||
    shelf.canthalRecessMm < 0
  )
    throw new Error("eyelid margin shelf recesses must be non-negative");
  const n: number = hostLoop.length;

  return hostLoop.map(
    (p: AutoMovieVector2Tuple, idx: number): AutoMovieVector2Tuple => {
      const prev: AutoMovieVector2Tuple = hostLoop[(idx - 1 + n) % n]!;
      const next: AutoMovieVector2Tuple = hostLoop[(idx + 1) % n]!;
      const nPrev: AutoMovieVector2Tuple = outwardEdgeNormal(prev, p);
      const nNext: AutoMovieVector2Tuple = outwardEdgeNormal(p, next);
      const nx: number = nPrev[0] + nNext[0];
      const ny: number = nPrev[1] + nNext[1];
      const norm: number = Math.hypot(nx, ny);
      const ux: number = norm > 1e-12 ? nx / norm : nPrev[0];
      const uy: number = norm > 1e-12 ? ny / norm : nPrev[1];
      const lidWeight: number = tarsal(p[0]);
      const midRecess: number =
        uy >= 0 ? shelf.upperRecessMm : shelf.lowerRecessMm;
      const recess: number =
        shelf.canthalRecessMm + (midRecess - shelf.canthalRecessMm) * lidWeight;
      return [p[0] + ux * recess, p[1] + uy * recess];
    },
  );
}

/** Outward unit normal of directed CCW edge `a -> b` in `[z, y]` frontal coordinates. */
function outwardEdgeNormal(
  a: AutoMovieVector2Tuple,
  b: AutoMovieVector2Tuple,
): AutoMovieVector2Tuple {
  const dz: number = b[0] - a[0];
  const dy: number = b[1] - a[1];
  const len: number = Math.hypot(dz, dy);
  if (!(len > 1e-12)) return [0, 0];
  // Counter-clockwise loop: interior is to the left (-dy, dz), outward is to the right (dy, -dz).
  return [dy / len, -dz / len];
}
