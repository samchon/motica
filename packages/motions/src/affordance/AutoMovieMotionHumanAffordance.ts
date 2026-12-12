import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanTravelLeaf,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanValidation } from "../internal/human-refusal-diagnostics/readHumanValidation";
import { affordanceOperate } from "../internal/affordance/affordanceOperate";
import { humanTravelLeafOpenDoor } from "../internal/door-traversal/humanTravelLeafOpenDoor";

/** Action templates that work an object's affordances. */
export namespace AutoMovieMotionHumanAffordance {
  /**
   * Open an articulated door at its handle and hold the requested opening.
   *
   * @param context The performer, door, handle and leaf travel.
   * @returns The prepared step and drive, or findings on the door, handle, or travel.
   */
  export function openDoor(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTravelLeaf.IParams>,
  ): ReturnType<typeof humanTravelLeafOpenDoor> {
    const prepared: IAutoMovieResult<
      ReturnType<typeof humanTravelLeafOpenDoor>, IAutoMovieMotionError, null
    > = readHumanValidation(context, () => humanTravelLeafOpenDoor(context));
    return prepared.success ? prepared.value : prepared;
  }

  /**
   * Work a mechanism with the chosen hand, then recover.
   *
   * The mechanism sets the hand's path and the timing of the approach, stroke
   * and return. A loaded hinge lengthens the stroke to fit its force budget.
   * Each driven part keeps its final travel after release.
   *
   * @param context The performer, mechanism, hand and optional balance request.
   * @returns The prepared operation, or findings on its mechanism, reach, or hand force.
   * @mechanics delegated
   */
  export function operate(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams>,
  ): ReturnType<typeof affordanceOperate> {
    return affordanceOperate(context);
  }
}
