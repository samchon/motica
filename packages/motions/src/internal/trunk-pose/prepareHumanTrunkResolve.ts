import { AutoMovieEngineTransform } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanTurnHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieSkeletonPoseResolution,
} from "@automovie/interface";

import { turnHumanPosture } from "../body-kinematics/turnHumanPosture";

/**
 * Prepare fixed raw trunk-bone demand for changing authored postures.
 * Parameter body: The unchanged canonical body.
 * Parameter requested: Actual names to snapshot; inspect goal-independent frames
 * or origins such as shoulder joint positions, rather than fitted limb
 * articulation.
 * Returns: Fresh demanded frames per actual posture, optionally borrowing
 * that synchronous query's exact FK workspace and admitting an explicit
 * current joint override as resolve does.
 */
export function prepareHumanTrunkResolve(
  body: IAutoMovieMotionHumanBody,
  requested: readonly AutoMovieHumanoidBone[],
): (
  posture: IAutoMovieMotionHumanPosture,
  joints?: IAutoMovieMotionHumanPosture["joints"],
) => IAutoMovieResolvedBones {
  const read: ReturnType<IAutoMovieSkeletonPoseResolution.IRig["prepareTuples"]> =
    body.poseResolution.prepareTuples(requested);
  const skeleton: string = body.skeleton.id;
  return (
    posture: IAutoMovieMotionHumanPosture,
    joints: IAutoMovieMotionHumanPosture["joints"] = posture.joints,
  ): IAutoMovieResolvedBones => {
    const staged: ReturnType<typeof read> = read(joints);
    const turned: IAutoMovieMotionHumanTurnHumanPosture.ITurned =
      turnHumanPosture({ ...posture, limbs: {} });
    return staged({
      skeleton,
      root: AutoMovieEngineTransform.of(turned.position, turned.rotation),
    });
  };
}
