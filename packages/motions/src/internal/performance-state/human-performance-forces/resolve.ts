import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanForce,
  IAutoMovieResult,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSustainedForce,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../IHumanPerformanceState";
import { readDeliveredForces } from "./readDeliveredForces";
import { sameForces } from "./sameForces";
import { refuseShiftingForces } from "../../performance-playback/prepare-human-playback-state/refuseShiftingForces";

/*
 * Delivers the forces the people's actions put on one another (a grip's pull,
 * `IAutoMovieMotionHumanActionPlan.forces`) to the performers they act on.
 *
 * The people are placed on the scene's forces alone; every placed action's
 * forces are then moved to film seconds, clipped to the seconds the action
 * plays, and the people are placed again with them beside the scene's, so a
 * pulled partner's laws read the pull through their context whatever order the
 * people are placed in. A pull must not depend on its own effect, so the
 * second placement's forces must equal the first's, or the performance is
 * refused, the rule the cues to an entity follow (`HumanPerformanceEntities`).
 * A performance whose actions exert no force is placed once.
 */

/**
 * The resolved performance, every exerted force delivered.
 * Parameter input: The performance's input.
 * Parameter place: Places the people with the exerted forces, in film
 * seconds, beside the scene's.
 * Returns: The resolved state.
 * On a force on a subject the performance does not perform, or forces that
 * change once their subjects answer them.
 */
export function resolve(
  input: IAutoMovieMotionHumanPerformance.IInput,
  place: (
    exerted: readonly IAutoMovieMotionHumanForce[],
  ) => IHumanPerformanceState,
): IAutoMovieResult<IHumanPerformanceState, IAutoMovieMotionError> {
  const first: IHumanPerformanceState = place([]);
  const given: IAutoMovieMotionHumanSustainedForce[] = readDeliveredForces(input, first);
  if (given.length === 0) return { success: true, value: first };
  const second: IHumanPerformanceState = place(given);
  return sameForces(readDeliveredForces(input, second), given)
    ? { success: true, value: second }
    : { success: false, value: second, errors: [refuseShiftingForces(given)] };
}
