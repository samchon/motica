import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import type { IAdmission as IPrepareStepDockAdmission } from "./IAdmission";
import { refuse } from "./refuse";

/**
 * Require a bounded two-step interval between distinct props.
 */
export function admit(params: IPrepareStepDockAdmission): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (params.duration < 1.2 || params.duration > 3)
    return refuse(
      "seconds",
      params.duration,
      "Boarding needs one bounded two-step interval",
      "Use a duration from 1.2 to 3 seconds",
    );
  if (
    params.docking !== undefined &&
    params.docking !== "stationary" &&
    params.docking !== "co-moving"
  )
    return refuse(
      "docking",
      params.docking,
      "Unknown docking mode",
      "Use stationary or co-moving docking",
    );
  if (params.from.prop === params.to.prop)
    return refuse(
      "to",
      params.to,
      "Both surfaces are on the same prop",
      "Name a distinct deck prop",
    );
  return { success: true, value: undefined };
}
