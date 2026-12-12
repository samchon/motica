import type { IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieHumanSkinCutLoop } from "../../../generation/AutoMovieHumanSkinCutLoop";
import { humanResultFailure } from "../../result/humanResultFailure";
import { HUMAN_SKIN_CUT_LOOP_STEPS } from "./HUMAN_SKIN_CUT_LOOP_STEPS";

/**
 * The loop's shares, or the premise that failed: the centre not on the part's side, or a ray that does not cross the surface within
 * reach, named by its clock.
 *
 * Each ray is walked outward in `STEPS` equal steps to the first change of sign and the crossing is closed in by bisection to the
 * rounding of the share, so a share is the first crossing from the centre and nothing is interpolated between columns.
 */
export function humanSkinCutLoopShares(input: AutoMovieHumanSkinCutLoop.IInput): IAutoMovieResult<
  number[],
  IAutoMovieGeometryError,
  null
> {
  function value(clock: number, share: number): number {
    return input.side(
      input.point(
        input.centre.u + share * input.semi.u * Math.cos(clock),
        input.centre.v + share * input.sense * input.semi.v * Math.sin(clock),
      ),
    );
  }
  if (value(0, 0) >= 0)
    return humanResultFailure(
      "the loop's centre does not stand on the part's side of the surface",
      "$input.centre", input.centre, "a loop centre inside the part's side", "surface",
    );
  const out: number[] = [];
  for (let k: number = 0; k < input.count; ++k) {
    const clock: number = (2 * Math.PI * k) / input.count;
    let inside: number = 0;
    // Infinity marks a ray with no sign change within reach.
    let outside: number = Infinity;
    for (let step: number = 1; step <= HUMAN_SKIN_CUT_LOOP_STEPS; ++step) {
      const share: number = (input.reach * step) / HUMAN_SKIN_CUT_LOOP_STEPS;
      if (value(clock, share) < 0) inside = share;
      else {
        outside = share;
        break;
      }
    }
    if (outside === Infinity)
      return humanResultFailure(
        `the ray at clock ${clock} does not cross the surface within the share ${input.reach}`,
        "$input.reach", { clock, reach: input.reach }, "a ray reach that crosses the surface", "surface",
      );
    for (let turn: number = 0; turn < 60 && outside - inside > Number.EPSILON * Math.max(1, outside); ++turn) {
      const middle: number = (inside + outside) / 2;
      if (value(clock, middle) < 0) inside = middle;
      else outside = middle;
    }
    out.push((inside + outside) / 2);
  }
  return { success: true, value: out };
}
