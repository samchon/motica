import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanTouchEffector,
  IAutoMovieMotionHumanTouchEffectorDirectionChoice,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_TOUCH_EFFECTOR_AXES } from "./prepare-human-touch-effector-direction/HUMAN_TOUCH_EFFECTOR_AXES";
import { readDirection } from "./prepare-human-touch-effector-direction/readDirection";
import { prepareHumanTouchEffectorAxis } from "./prepareHumanTouchEffectorAxis";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * A direction of the hand in its rest frame.
 * Parameter side: The hand.
 * Returns: The reader of the unit vector of an axis, or of weights on the three
 * anatomical axes.
 * A `parameter` refusal on `direction` that lists the
 * hand's axes, when every weight is zero.
 */
export function prepareHumanTouchEffectorDirection(
  side: AutoMovieHumanSide,
): (
  direction: IAutoMovieMotionHumanTouchEffector.Direction,
) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const axisOf: ReturnType<typeof prepareHumanTouchEffectorAxis> =
    prepareHumanTouchEffectorAxis(side);
  const fingers: IAutoMovieVector3 = axisOf("fingers");
  const palm: IAutoMovieVector3 = axisOf("palm");
  const thumb: IAutoMovieVector3 = axisOf("thumb");
  return (
    direction: IAutoMovieMotionHumanTouchEffector.Direction,
  ): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> => {
    const mode: IAutoMovieMotionHumanTouchEffectorDirectionChoice =
      readDirection(direction);
    if (mode.type === "axis") return { success: true, value: axisOf(mode.axis) };
    const { weights } = mode;
    const sum: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.add(
        AutoMovieEngineVector3.add(
          { x: 0, y: 0, z: 0 },
          AutoMovieEngineVector3.scale(fingers, weights.fingers ?? 0),
        ),
        AutoMovieEngineVector3.scale(palm, weights.palm ?? 0),
      ),
      AutoMovieEngineVector3.scale(thumb, weights.thumb ?? 0),
    );
    if (AutoMovieEngineVector3.length(sum) <= 1e-9)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "direction",
        value: direction,
        feasible: {
          kind: "alternatives",
          values: HUMAN_TOUCH_EFFECTOR_AXES,
        },
        reason:
          "a direction of the hand weighs its three axes, and every weight given is 0, so it points nowhere",
        fix: "name one of the hand's axes, or give at least one axis a weight that is not 0",
      });
    return { success: true, value: AutoMovieEngineVector3.normalize(sum) };
  };
}
