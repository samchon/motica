import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanBodyApertures,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { humanLoftApertureSigned } from "../../loft-sampling/loft-aperture/humanLoftApertureSigned";
import { humanBodyAperturesSplit } from "./humanBodyAperturesSplit";

/**
 * Stations refined wherever a chain's rings pass near an opening.
 *
 * An interval between consecutive stations is split into SPACING mm steps
 * when its end or middle ring has a point within REACH of an opening's cut
 * outline, so the cut is traced finely whatever the bisection chose and
 * whatever the orientation of the chain's sections.
 *
 * @param apertures Prepared openings.
 * @param target Chain being lofted.
 * @param heights Increasing stations from the bisection.
 * @param phases Probe phases, the chain's own ring phases.
 */
export function humanBodyAperturesRefine(
  apertures: readonly IAutoMovieHumanBodyApertures.IPrepared[],
  target: IAutoMovieLoftChain,
  heights: readonly number[],
  phases: readonly number[],
): IAutoMovieResult<number[], IAutoMovieGeometryError, null> {
  const REACH: number = 2;
  if (!apertures.length) return { success: true, value: [...heights] };
  function near(s: number): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
    const ring: ReturnType<typeof AutoMovieEngineLoftChain.ring> = AutoMovieEngineLoftChain.ring(target, s, phases);
    if (!ring.success) return ring;
    const value: boolean = ring.value.some(
      (p: [number, number, number]): boolean =>
        apertures.some(
          (a: IAutoMovieHumanBodyApertures.IPrepared): boolean =>
            humanLoftApertureSigned(a.outline, p, REACH) < REACH,
        ),
    );
    return { ...ring, value };
  }

  // Rows near an opening at the spacing: the opening is a trim loop in its
  // base's chart, so no row has to resolve a slit's thickness as the cut by
  // position once needed; rows at half a thin slit's thickness multiplied
  // the rows near it without bound.
  return humanBodyAperturesSplit(heights, near);
}
