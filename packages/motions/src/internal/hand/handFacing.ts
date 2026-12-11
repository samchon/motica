import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanHand,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareSolveHumanHandDirection } from "../hand-kinematics/prepareSolveHumanHandDirection";
import { prepareRotation } from "../hand-placement/human-hand/prepareRotation";
import { PARALLEL } from "./PARALLEL";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Turns a named hand orientation (where the fingers point, where the palm
 * faces) into the hand's rotation from its rest.
 */
export function handFacing(
  props: IAutoMovieMotionHumanHand.IFacingProps,
): IAutoMovieResult<IAutoMovieQuaternion, IAutoMovieMotionError, null> {
  const fingers: IAutoMovieVector3 = prepareSolveHumanHandDirection(
    props.side,
    props.facing.fingers,
  )(0);
  const palm: IAutoMovieVector3 = prepareSolveHumanHandDirection(
    props.side,
    props.facing.palm,
  )(0);
  if (
    AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.cross(
        AutoMovieEngineVector3.normalize(fingers),
        AutoMovieEngineVector3.normalize(palm),
      ),
    ) < PARALLEL
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "facing",
      value: `${JSON.stringify(props.facing.fingers)} / ${JSON.stringify(props.facing.palm)}`,
      reason:
        "the fingers and the palm are named along one line, which leaves the hand's turn about it unstated",
      fix: "name a palm direction across the fingers' direction",
    });
  return { success: true, value: prepareRotation(props.side)({ fingers, palm }) };
}
