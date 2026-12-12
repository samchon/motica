import { AutoMovieEngineEnvelope } from "@automovie/engine";

import { humanEyelidPrepareSmoothstep } from "../head/eyelid/humanEyelidPrepareSmoothstep";
import type { IHumanLidPoint } from "./IHumanLidPoint";

/**
 * Bind the pitch of a spherical aperture between its two canthi.
 *
 * Barr (1984), Global and Local Deformations of Solid Primitives, twist
 * about Z. Rotate each transverse section by an angle depending only on
 * its lateral coordinate. On the unit sphere this preserves latitude and
 * the separation of the two lids at a given latitude. The caller applies
 * the rotation directly to elevation before sampling the turned globe.
 *
 * ESTIMATE. As in the tarsal taper of prepareHumanTarsalFraction, the
 * motion meets each canthus with zero slope. Centre the peak on the gaze
 * axis and fit each half with cubic Hermite interpolation. This fixes the
 * canthi without rotating their local tangent into the surrounding skin.
 *
 * @param first End of the aperture towards negative Z.
 * @param last End of the aperture towards positive Z.
 * @returns Share of common pitch at the lateral component of a unit ray.
 */
export function prepareHumanLidTurn(
  first: IHumanLidPoint,
  last: IHumanLidPoint,
): (z: number) => number {
  const smooth: (ratio: number) => number = AutoMovieEngineEnvelope.prepareSmooth();
  const negative: (z: number) => number =
    humanEyelidPrepareSmoothstep(Math.sin(first.latitude), 0, smooth);
  const positive: (z: number) => number =
    humanEyelidPrepareSmoothstep(Math.sin(last.latitude), 0, smooth);
  return (z: number): number => z < 0 ? negative(z) : positive(z);
}
