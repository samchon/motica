import { AutoMovieEngineKinematics } from "@automovie/engine";
import type {
  IAutoMovieHumanPreparedSkin,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanCaptureBodyFrame } from "./IHumanCaptureBodyFrame";
import { humanCaptureSphereDistance } from "./humanCaptureSphereDistance";

/**
 * The fixed camera distance for all whole-body views, in metres.
 *
 * A raised arm can leave the neutral box. Preserve its original camera
 * margin on a sphere that includes every posed joint. A sphere of radius
 * R viewed at 3.6 R subtends a half angle of asin(1/3.6), 16.13 degrees,
 * within the square camera's 17.5 degree half field. Each pose occurs in
 * consecutive views, so only its first view needs forward kinematics.
 *
 * @param prepared The skin's skeleton and conventions for joint rotations.
 * @param frames The ordered whole-body pose sweep.
 * @param centre The neutral box centre in the skeleton's model frame.
 * @param size The neutral box diagonal in metres.
 */
export function humanCaptureBodyDistance(
  prepared: Pick<
    IAutoMovieHumanPreparedSkin,
    "skeleton" | "jointAxes" | "restFrames"
  >,
  frames: readonly IHumanCaptureBodyFrame[],
  centre: IAutoMovieVector3,
  size: number,
): number {
  const resolve: (pose: IAutoMoviePose) => readonly IAutoMovieResolvedBone[] =
    AutoMovieEngineKinematics.prepareResolvePose(
      prepared.skeleton,
      prepared.jointAxes,
      prepared.restFrames,
    );
  let radiusSquared: number = size * size / 4;
  let previous: number = -1;
  for (const frame of frames) {
    if (previous === frame.entryIndex) continue;
    previous = frame.entryIndex;
    const bones: readonly IAutoMovieResolvedBone[] = resolve({
      skeleton: prepared.skeleton.id,
      root: null,
      joints: [...frame.entry.joints],
    });
    for (const { worldPosition: point } of bones)
      radiusSquared = Math.max(
        radiusSquared,
        (point.x - centre.x) ** 2 +
          (point.y - centre.y) ** 2 +
          (point.z - centre.z) ** 2,
      );
  }
  return humanCaptureSphereDistance(Math.sqrt(radiusSquared));
}
