import type {
  IAutoMoviePhysicalSimulationError,
  IAutoMovieResult,
  IAutoMovieSolvePhysicalArticulationTargets,
} from "@automovie/interface";

import {
  prepareSolvePhysicalTargetForest,
} from "../physical-contact-tracking/prepareSolvePhysicalTargetForest";

export function prepareSolvePhysicalArticulationTargets(
  fixed: Pick<IAutoMovieSolvePhysicalArticulationTargets.IInput, "profile" | "bones">,
): (
  moment: Omit<
    IAutoMovieSolvePhysicalArticulationTargets.IInput,
    "profile" | "bones"
  >,
) => IAutoMovieResult<IAutoMovieSolvePhysicalArticulationTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMovieSolvePhysicalArticulationTargets.IResult | null> {
  const solve: ReturnType<typeof prepareSolvePhysicalTargetForest> =
    prepareSolvePhysicalTargetForest({
      bones: fixed.bones,
      segments: fixed.profile.segments,
      joints: fixed.profile.joints,
    });
  return (
    moment: Omit<
      IAutoMovieSolvePhysicalArticulationTargets.IInput,
      "profile" | "bones"
    >,
  ): IAutoMovieResult<IAutoMovieSolvePhysicalArticulationTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMovieSolvePhysicalArticulationTargets.IResult | null> => {
    const result = solve({
      iterations: moment.iterations,
      tolerance: moment.tolerance,
      measure: moment.measure,
      linearize: moment.linearize,
      targets: moment.targets,
    });
    if (!result.success)
      return { ...result, value: result.value === null ? null : measured(result.value) };
    return { ...result, value: measured(result.value) };
  };

  function measured(
    value: IAutoMovieSolvePhysicalArticulationTargets.IResult,
  ): IAutoMovieSolvePhysicalArticulationTargets.IResult {
    return { targets: value.targets, residual: value.residual };
  }
}
