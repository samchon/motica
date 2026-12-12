import type {
  IAutoMovieJointPose,
  IAutoMoviePrepareJointRotationProjection,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { AutoMovieEngineKinematicsJointRotation } from "../../kinematics/AutoMovieEngineKinematicsJointRotation";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import type { AutoMovieEngineMotionJointProjectionReader } from "../../motion/AutoMovieEngineMotionJointProjectionReader";
import type { IMiss } from "./IMiss";
import type { PairReader } from "./PairReader";

/**
 * Prepare how far the effector, clamped to its range, shows a local demand, and
 * in paired mode the projection it shows.
 */
export function prepareMissed(
  project: AutoMovieEngineMotionJointProjectionReader,
  projectWithQuaternion: PairReader | undefined,
  composeEffector: AutoMovieEngineKinematicsJointRotation.IComposer,
  paired: boolean,
): (local: IAutoMovieQuaternion) => IMiss {
  const projection: (
    local: IAutoMovieQuaternion,
  ) => IAutoMoviePrepareJointRotationProjection.IProjection =
    projectWithQuaternion ??
    ((
      local: IAutoMovieQuaternion,
    ): IAutoMoviePrepareJointRotationProjection.IProjection => {
      const joint: IAutoMovieJointPose = project(local);
      return { joint, quaternion: composeEffector(joint) };
    });
  return (local: IAutoMovieQuaternion): IMiss => {
    const {
      joint,
      quaternion,
    }: IAutoMoviePrepareJointRotationProjection.IProjection = projection(local);
    return {
      miss: AutoMovieEngineQuaternion.angleAfterNormalize(quaternion, local),
      projection: paired
        ? {
            local,
            joint: {
              bone: joint.bone,
              flexion: joint.flexion,
              abduction: joint.abduction,
              twist: joint.twist,
            },
            quaternion: {
              x: quaternion.x,
              y: quaternion.y,
              z: quaternion.z,
              w: quaternion.w,
            },
          }
        : undefined,
    };
  };
}
