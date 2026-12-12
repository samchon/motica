import { AutoMovieEngineLoftViewSource } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanHeadDomeHost,
  IAutoMovieLoftViewSource,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanHeadDomeHostLocate } from "./humanHeadDomeHostLocate";

/**
 * Locate a supplied placement point in the original source's parallel planes.
 *
 * @param parent Identical original parent source.
 * @param point World placement point, calibration mm, which may lie off the
 *   parent surface.
 * @returns Complete parent-plane datum in its own physical source station
 *   clock.
 * @evidence contracts/common.md#principled-implementation Inverts the original axis plane equation over its declared source domain, then retains that exact frame and original scalar preparation.
 * @evidence contracts/common.md#clear-and-simple-design Explicit parallel-plane admission and one bracketed source-plane inverse precede native curvature reading.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts No world-Y/station equivalence, child relocation, domain clamp, mesh footpoint or proxy fallback is assumed.
 * @evidence contracts/common.md#meaningful-documentation Parallel planes must bracket the supplied point; the result establishes its plane but not surface incidence. A missing plane is an explicit premise failure.
 * @evidence contracts/performance.md#efficient-algorithms Original scalar admission takes linear time/retained storage in parent knots. Constant endpoint reads and at most fifty-six inverse iterations retain the axis owner's at-query cost; each iteration uses fixed temporary storage.
 * @evidence contracts/performance.md#reuse-equivalent-work The shared plane inverse receives the identical admitted source; it performs no second admission.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Only the returned caller-owned parent datum survives; no global cache or emitted surface is retained.
 */
export function humanHeadDomeHostAttachment(
  parent: IAutoMovieViewPart,
  point: AutoMovieVector3Tuple,
): IAutoMovieHumanHeadDomeHost.IHost {
  const admitted: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(parent);
  if (admitted === null || !admitted.success)
    throw new Error(
      `Dome parent ${parent.name} has no admitted original direct field`,
    );
  return humanHeadDomeHostLocate(parent, admitted.value, point);
}
