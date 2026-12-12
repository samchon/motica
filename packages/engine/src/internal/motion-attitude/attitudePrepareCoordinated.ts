import type {
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionAttitude } from "../../motion/AutoMovieEngineMotionAttitude";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { refuseKernel } from "../motion-validation/refuseKernel";

/**
 * Turns a body so the force along its up axis gives it its acceleration.
 */
export function attitudePrepareCoordinated(
  source: IAutoMovieVector3,
): (
  props: AutoMovieEngineMotionAttitude.ICoordinated,
) =>
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionAttitude.ICoordinatedResult, never>
  | IKernelRefusal<AutoMovieEngineMotionAttitude.CoordinatedRefusal> {
  const gravity: IAutoMovieVector3 = AutoMovieEngineVector3.copy(source);
  const weight: number = AutoMovieEngineVector3.length(gravity);
  const against: IAutoMovieVector3 | undefined =
    weight === 0
      ? undefined
      : AutoMovieEngineVector3.scale(gravity, -1 / weight);
  return (
    props: AutoMovieEngineMotionAttitude.ICoordinated,
  ):
    | IAutoMovieResult.ISuccess<AutoMovieEngineMotionAttitude.ICoordinatedResult, never>
    | IKernelRefusal<AutoMovieEngineMotionAttitude.CoordinatedRefusal> => {
    const force: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      props.acceleration,
      gravity,
    );
    const size: number = AutoMovieEngineVector3.length(force);
    // A difference no larger than the rounding of its operands has no direction.
    if (
      !(
        size >
        Number.EPSILON *
          Math.max(weight, AutoMovieEngineVector3.length(props.acceleration))
      )
    )
      return refuseKernel(
        "freefall",
        "acceleration",
        size,
        "Keep the attitude before the fall: in free fall no force sets one.",
      );
    const up: IAutoMovieVector3 = AutoMovieEngineVector3.scale(force, 1 / size);
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
      up,
      AutoMovieEngineVector3.normalize(props.forward),
    );
    const sine: number = AutoMovieEngineVector3.length(across);
    if (sine <= Number.EPSILON)
      return refuseKernel(
        "forward",
        "forward",
        sine,
        "Give a nose direction off the carrying force's line.",
      );
    const left: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      across,
      1 / sine,
    );
    const nose: IAutoMovieVector3 = AutoMovieEngineVector3.cross(left, up);
    const upright: IAutoMovieVector3 = against ?? up;
    // The bank is read between the body's left and the level left, both square
    // to the nose: turning left lowers the body's left side.
    const level: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
      upright,
      nose,
    );
    return {
      success: true,
      value: {
        rotation: AutoMovieEngineMath.quaternionFromBasis(left, up, nose),
        tilt:
          Math.atan2(
            AutoMovieEngineVector3.length(
              AutoMovieEngineVector3.cross(upright, up),
            ),
            AutoMovieEngineVector3.dot(upright, up),
          ) / AutoMovieEngineQuaternion.DEG2RAD,
        bank:
          AutoMovieEngineVector3.length(level) > Number.EPSILON
            ? Math.atan2(
                AutoMovieEngineVector3.dot(up, level),
                AutoMovieEngineVector3.dot(left, level),
              ) / AutoMovieEngineQuaternion.DEG2RAD
            : 0,
        load: size / weight,
      },
    };
  };
}
