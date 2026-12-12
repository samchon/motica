import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import { chooseHumanTouchStance } from "../touch-placement/chooseHumanTouchStance";
import type { IHumanTargetFeasible } from "./IHumanTargetFeasible";

/**
 * The first feasible of a law's candidate sites or grips (Miller and Allen
 * 2004, IEEE Robotics and Automation Magazine 11(4):110-122, "Future
 * Directions", p. 122: each candidate grasp "is tested ... and if the grasp
 * is feasible (there is no conflict with the arm kinematics and the hand or
 * arm is not blocked by an obstacle), it is evaluated").
 *
 * Feasibility is the whole test here: a candidate's `test` is the law's own
 * reach and clearance of the hand and arm, and a reach refusal it raises
 * marks it infeasible. The paper's grasp quality, the friction-based ε1 of
 * its "Quality Measures", is not read, so the feasible candidates are equal
 * and the law's declared order decides, as a stance's does
 * (`chooseHumanTouchStance`, whose candidate loop and refusal
 * this shares): the first feasible candidate is taken and those after it are
 * not tested.
 * Parameter props: The candidates in the law's order and the test of one.
 * Returns: The first feasible candidate's result.
 * If none is feasible, return the original refusals in trial order.
 */
export function humanTargetFeasible<Candidate, Result>(
  props: IHumanTargetFeasible<Candidate, Result>,
): IAutoMovieResult<Result, IAutoMovieMotionError, null> {
  return chooseHumanTouchStance<Candidate, Result>({
    candidates: props.candidates,
    reach: props.test,
  });
}
