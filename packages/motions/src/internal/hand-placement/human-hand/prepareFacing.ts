import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanHand,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { prepareSolveHumanHandDirection } from "../../hand-kinematics/prepareSolveHumanHandDirection";
import { prepareRotation } from "./prepareRotation";

/**
 * The hand's world rotation from its rest for a named orientation.
 * Parameter side: The hand.
 * Parameter facing: Where the fingers point and the palm faces, by name.
 * Returns: The reader of the rotation at the performer's heading, degrees
 * about +Y.
 */
export function prepareFacing(
  side: AutoMovieHumanSide,
  facing: IAutoMovieMotionHumanHand.IFacing,
): (yaw: number) => IAutoMovieQuaternion {
  const rotation: ReturnType<typeof prepareRotation> = prepareRotation(side);
  const fingers: ReturnType<typeof prepareSolveHumanHandDirection> =
    prepareSolveHumanHandDirection(side, facing.fingers);
  const palm: ReturnType<typeof prepareSolveHumanHandDirection> =
    prepareSolveHumanHandDirection(side, facing.palm);
  // Only built-in gesture and meet orientations arrive here.
  if (!fingers.success || !palm.success)
    throw new Error("A built-in hand orientation needs two valid directions.");
  return (yaw: number): IAutoMovieQuaternion =>
    rotation({ fingers: fingers.value(yaw), palm: palm.value(yaw) });
}
