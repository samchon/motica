import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieMotionHumanTouchEffectorWeights,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { prepareHumanTouchEffectorAxis } from "./prepareHumanTouchEffectorAxis";
import { prepareHumanTouchEffectorDirection } from "./prepareHumanTouchEffectorDirection";

/**
 * The effector's point relative to the wrist joint and its facing and along
 * directions, all in the hand's rest frame.
 * Parameter body: The body.
 * Parameter side: The hand.
 * Returns: The reader of an effector's point, metres, and two unit directions.
 */
export function prepareHumanTouchEffectorLocal(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (
  effector: IAutoMovieMotionHumanTouchEffector.IEffector,
) => IAutoMovieResult<IAutoMovieMotionHumanTouchEffector.ILocalResult, IAutoMovieMotionError> {
  const hand: number = body.measure.hand;
  const axisOf: ReturnType<typeof prepareHumanTouchEffectorAxis> =
    prepareHumanTouchEffectorAxis(side);
  const directionOf: ReturnType<typeof prepareHumanTouchEffectorDirection> =
    prepareHumanTouchEffectorDirection(side);
  return (
    effector: IAutoMovieMotionHumanTouchEffector.IEffector,
  ): IAutoMovieResult<IAutoMovieMotionHumanTouchEffector.ILocalResult, IAutoMovieMotionError> => {
    const surface: IAutoMovieMotionHumanHand.IFrame = humanHandPrepareOffset(
      body,
      side,
      effector.surface,
      effector.shape,
    )(effector.curl ?? 0);
    let point: IAutoMovieVector3 = surface.point;
    for (const [name, share] of Object.entries(effector.tool ?? {}) as [
      keyof IAutoMovieMotionHumanTouchEffectorWeights,
      number,
    ][])
      point = AutoMovieEngineVector3.add(
        point,
        AutoMovieEngineVector3.scale(axisOf(name), share * hand),
      );
    const errors: IAutoMovieMotionError[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    function direction(axis: "facing" | "along", own: IAutoMovieVector3): IAutoMovieVector3 {
      const input: typeof effector.facing = effector[axis];
      if (input === undefined) return own;
      const result: ReturnType<typeof directionOf> = directionOf(input);
      if (result.warnings !== undefined) warnings.push(...result.warnings);
      if (result.success) return result.value;
      for (const error of result.errors) errors.push({ ...error, path: axis, axis });
      return own;
    }
    // A point or skin-depth read does not depend on either orientation.
    const value: IAutoMovieMotionHumanTouchEffector.ILocalResult = {
      point,
      normal: direction("facing", surface.normal),
      forward: direction("along", surface.forward),
    };
    const notes: Pick<ReturnType<typeof directionOf>, "warnings"> = warnings.length === 0 ? {} : { warnings };
    return errors.length === 0
      ? { success: true, value, ...notes }
      : { success: false, value, errors, ...notes };
  };
}
