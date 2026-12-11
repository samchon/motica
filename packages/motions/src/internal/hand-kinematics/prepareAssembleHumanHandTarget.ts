import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanArmTarget,
  IAutoMovieMotionHumanBend,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanTarget,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import type { prepareHumanArmTargetTarget } from "../arm-targeting/prepareHumanArmTargetTarget";

/**
 * Assemble a full hand target with its original default or authored elbow.
 */
export function prepareAssembleHumanHandTarget(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  options: IAutoMovieMotionHumanTarget.IHand,
  surface: IAutoMovieMotionHumanHand.Surface,
  shape: IAutoMovieMotionHumanHand.Shape,
  emit?: ITargetEmitter,
): (
  posture: IAutoMovieMotionHumanBend.ISolve["posture"],
  point: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
  wrist: () => IAutoMovieVector3,
) => IAutoMovieMotionHumanArmTarget.ITarget {
  const authored: boolean =
    options.bend !== undefined || options.out !== undefined;
  const curl: Pick<IAutoMovieMotionHumanArmTarget.ITarget, "curl"> =
    options.curl === undefined ? {} : { curl: options.curl };
  const elbow = prepareElbow();
  function prepareElbow(): IElbow {
    try {
      if (authored) {
        const bend = AutoMovieMotionHumanBend.prepareArm(
          body,
          side,
          options.bend,
          options.out ?? 0,
        );
        return (posture) => bend(posture);
      }
      const bend: AutoMovieMotionHumanBend.PresetReader = AutoMovieMotionHumanBend.prepareSolve({
        body,
        side,
        fallback: "hang",
      });
      return (posture, rotation, wrist) =>
        bend({ posture, point: wrist(), rotation }).value;
    } catch (error) {
      return (_posture, _rotation, wrist): never => {
        if (!authored) wrist();
        throw error;
      };
    }
  }
  return (
    posture: IAutoMovieMotionHumanBend.ISolve["posture"],
    point: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
    wrist: () => IAutoMovieVector3,
  ): IAutoMovieMotionHumanArmTarget.ITarget => {
    const bend: IAutoMovieVector3 = elbow(posture, rotation, wrist);
    if (emit !== undefined) return emit({ point, rotation, bend, ...curl });
    return { surface, shape, point, rotation, bend, ...curl };
  };
}

type IElbow = (
  posture: IAutoMovieMotionHumanBend.ISolve["posture"],
  rotation: IAutoMovieQuaternion,
  wrist: () => IAutoMovieVector3,
) => IAutoMovieVector3;

/**
 * Existing surface-offset emitter retained only by the prepared hand owner.
 */
type ITargetEmitter = ReturnType<
  typeof prepareHumanArmTargetTarget
>;
