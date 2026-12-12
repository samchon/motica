import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanWalkPace, IAutoMovieResult } from "@automovie/interface";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

import type { IWalkPace } from "./IWalkPace";
import { WALK_PACE_LONGEST } from "./WALK_PACE_LONGEST";
import { fitWalkPaceTravelled } from "./fitWalkPaceTravelled";
import { prepareWalkPace } from "./prepareWalkPace";

/**
 * The timing with the fewest steps whose cruising step is no longer than the
 * longest one: at least two steps whenever there is a way to go, one step the
 * whole way being a lunge, the pelvis crossing the distance over a single
 * stance.
 * Parameter props: The distance, the asked speed, the swing and the period law.
 * Parameter longest: The longest step, metres.
 * Returns: The timing.
 */
export function fitWalkPace(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  props: IAutoMovieMotionHumanWalkPace.IProps,
  longest: number,
): IAutoMovieResult<IWalkPace, IAutoMovieMotionError, null> {
  if (props.travel !== undefined && props.distance >= 1e-6)
    return fitWalkPaceTravelled(context, props, props.travel, longest);
  const least: number = Math.max(
    props.distance < 1e-6 ? 1 : 2,
    Math.ceil(props.distance / longest - 1e-9),
  );

  // The cruising step is `D / (n - E)`, `E` the steps the ramps' excess
  // over their formula costs (`excess / 2T`), which settles as `n` grows;
  // each added step lowers it until it is no longer than the longest. A
  // plan that would take longer than `WALK_PACE_LONGEST` to get there is
  // refused.
  let pace: IWalkPace = prepareWalkPace({ ...props, steps: least, longest });
  for (
    let steps: number = least + 1;
    props.distance >= 1e-6 && pace.stride > longest * (1 + 1e-6);
    steps++
  ) {
    if (pace.last > WALK_PACE_LONGEST)
      return humanValidationFailure(context, [{
        kind: "parameter",
        axis: "pace",
        value: pace.last,
        feasible: { kind: "range", minimum: 0, maximum: WALK_PACE_LONGEST, unit: "s" },
        reason: `a walk of ${props.distance.toFixed(3)} m finds no step count whose cruising step is at most ${longest.toFixed(3)} m within ${WALK_PACE_LONGEST} s`,
        fix: "divide the route into shorter walks or choose a gait that can cover it in the supported time",
      }]);
    pace = prepareWalkPace({ ...props, steps, longest });
  }
  return { success: true, value: pace };
}
