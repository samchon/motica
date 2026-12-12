import type { IAutoMovieMotionHumanBase } from "@automovie/interface";

import type { IStandingExerciseStride } from "./IStandingExerciseStride";

/**
 * The lead foot's bearing on its footprint.
 *
 * @param stride The stance.
 * @param start When the foot lands.
 * @param end When it leaves.
 * @returns The support.
 */
export function standingExerciseStrideContact(
  stride: IStandingExerciseStride,
  start: string,
  end: string,
): IAutoMovieMotionHumanBase.ISupportContact<string> {
  return {
    effector: { type: "foot", side: stride.lead, point: stride.step.point ?? "ball" },
    target: stride.step.target,
    start,
    end,
  };
}
