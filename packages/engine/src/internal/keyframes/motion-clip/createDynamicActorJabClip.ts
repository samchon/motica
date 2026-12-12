import {
  IAutoMovieMotion,
  IAutoMoviePose,
  type IAutoMovieCreateDynamicActorJabClip,
} from "@automovie/interface";

import {
  weightActorArmPose,
} from "../../actor-synthesis/weightActorArmPose";
import { prepareEase } from "../motion-sampling/prepareEase";
import { createDynamicActorPoseClip } from "./createDynamicActorPoseClip";

/**
 * Bake a moving strike goal with an easeIn envelope to the 40% peak and
 * easeOut retraction over the remaining positive second duration. An
 * unresolved target sample returns null.
 */
export function createDynamicActorJabClip(
  props: IAutoMovieCreateDynamicActorJabClip.IProps,
): IAutoMovieMotion | null {
  const peak: number = props.duration * 0.4;
  const span: number = props.duration - peak;
  const rise: (ratio: number) => number = prepareEase("easeIn");
  const retract: (ratio: number) => number = prepareEase("easeOut");
  return createDynamicActorPoseClip({
    ...props,
    landmarks: [peak],
    poseAt: (t: number): IAutoMoviePose | null => {
      const pose: IAutoMoviePose | null = props.poseAt(t);
      if (pose === null) return null;
      // Both pieces meet at 1 on the peak.
      const weight: number =
        t < peak ? rise(t / peak) : 1 - retract((t - peak) / span);
      return weightActorArmPose(props.skeleton, pose, weight);
    },
  });
}
