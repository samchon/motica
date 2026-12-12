import { AutoMovieEngineTransform } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointPose,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";

/**
 * A posture whose joints are all written, as a pose.
 */
export function preparePosedHumanFrame({
  skeleton: { id },
}: IAutoMovieMotionHumanBody): (
  posture: IAutoMovieMotionHumanPosture,
) => IAutoMoviePose {
  return (posture: IAutoMovieMotionHumanPosture): IAutoMoviePose => {
    const rotation: IAutoMovieQuaternion =
      Object.is(posture.pitch, 0) &&
      Object.is(posture.roll, 0) &&
      Object.is(posture.yaw, 0)
        ? { x: 0, y: 0, z: 0, w: 1 }
        : humanPostureHeading(posture);
    const source: IAutoMovieMotionHumanPosture["joints"] = posture.joints;
    const keys: string[] = Object.keys(source);
    const count: number = keys.length;
    const joints: IAutoMovieJointPose[] = new Array<IAutoMovieJointPose>(count);
    for (let i: number = 0; i < count; ++i) {
      const bone: AutoMovieHumanoidBone = keys[i] as AutoMovieHumanoidBone;
      const tuple: readonly [number, number, number] = source[bone]!;
      joints[i] = {
        bone,
        flexion: tuple[0],
        abduction: tuple[1],
        twist: tuple[2],
      };
    }
    return {
      skeleton: id,
      root: AutoMovieEngineTransform.of({ ...posture.root }, rotation),
      joints,
    };
  };
}
