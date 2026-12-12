import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointAxes,
  IAutoMovieMotion,
  IAutoMovieRestFrame,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import type { IAutoMovieRenderModelObject } from "../../scene/IAutoMovieRenderModelObject";
import type { IPlayer } from "./IPlayer";
import { prepareApplyPose } from "./prepareApplyPose";
import { prepareDeferredMotionSampler } from "./prepareDeferredMotionSampler";

/**
 * Bind a clip to a built model and its rig, preparing the sampler, expression
 * joints, gaze, ROM clamp and pose writer once.
 *
 * The clamp is prepared only when `clampToRom` is true. Without `restFrames`,
 * sampled joint angles are raw rig-space; with them, they are read as clinical
 * and mapped into the rig's rest-relative space.
 */
export function createPlayer(
  target: IAutoMovieRenderModelObject,
  skeleton: IAutoMovieSkeleton,
  motion: IAutoMovieMotion,
  jointAxes: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>> | undefined,
  clampToRom: boolean,
  restFrames: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>> | undefined,
): IPlayer {
  return {
    target,
    sampleMotion: prepareDeferredMotionSampler(motion),
    cursor: { segment: 0 },
    express: AutoMovieEngineKinematics.prepareResolveExpressionJoints(
      skeleton,
      target.expressionJoints ?? [],
      target.visemeJoints ?? [],
    ),
    look: AutoMovieEngineKinematics.prepareResolveLookAt(target.lookAt),
    clamp: clampToRom
      ? AutoMovieEngineKinematics.prepareClampPose(skeleton)
      : undefined,
    place: prepareApplyPose(target, skeleton, jointAxes, restFrames),
    lastSample: null,
    lastUpdateSeconds: null,
  };
}
