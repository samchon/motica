import { AutoMovieEngineTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTurnHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieSkeletonPoseResolution,
} from "@automovie/interface";

import { turnHumanPosture } from "../body-kinematics/turnHumanPosture";
import { GAZE_BONE_NAMES } from "./GAZE_BONE_NAMES";
import type { GazeBoneMode } from "./GazeBoneMode";

/**
 * Read actual gaze frames through the body's demand of the mode's names: the
 * posture's set joints and root by forward kinematics, its limb goals ignored
 * (the trunk, the head and the eyes depend on no limb goal).
 * Parameter body: The unchanged canonical body owning its genuine FK producer.
 * Parameter mode: The existing direction, cervical-rest or eye-solving name set.
 * Returns: Fresh demanded maps/frames, after every current joint receives
 * ordinary ordered admission, of the current raw authored posture, retaining
 * whole-body root rotation, with a current ordered authored override of its
 * joints where given.
 */
export function prepareHumanGazeBones(
  body: IAutoMovieMotionHumanBody,
  mode: GazeBoneMode,
): (
  posture: IAutoMovieMotionHumanPosture,
  joints?: IAutoMovieMotionHumanPosture["joints"],
) => IAutoMovieResolvedBones {
  const read: ReturnType<IAutoMovieSkeletonPoseResolution.IRig["prepareTuples"]> =
    body.poseResolution.prepareTuples(GAZE_BONE_NAMES[mode]);
  const skeleton: string = body.skeleton.id;
  return (
    posture: IAutoMovieMotionHumanPosture,
    joints: IAutoMovieMotionHumanPosture["joints"] = posture.joints,
  ): IAutoMovieResolvedBones => {
    const turned: IAutoMovieMotionHumanTurnHumanPosture.ITurned =
      turnHumanPosture({ ...posture, limbs: {} });
    return read(joints)({
      skeleton,
      root: AutoMovieEngineTransform.of(turned.position, turned.rotation),
    });
  };
}
