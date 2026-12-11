import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import { AutoMovieEngineLoftChain } from "@automovie/engine";
import type {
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
): number[] {
  if (!apertures.length) return [...heights];
  function near(s: number): boolean {
    return humanCalibratedValue(AutoMovieEngineLoftChain.ring(target, s, phases)).some(
      (p: [number, number, number]): boolean =>
        apertures.some(
          (a: IAutoMovieHumanBodyApertures.IPrepared): boolean =>
            humanLoftApertureSigned(a.outline, p, REACH) < REACH,
        ),
    );
  }

  // Rows near an opening at the spacing: the opening is a trim loop in its
  // base's chart, so no row has to resolve a slit's thickness as the cut by
  // position once needed; rows at half a thin slit's thickness multiplied
  // the rows near it without bound.
  return humanBodyAperturesSplit(heights, near);
}

/**
 * Distance around an opening's outline that still counts as near, mm.
 */
const REACH: number = 2;
