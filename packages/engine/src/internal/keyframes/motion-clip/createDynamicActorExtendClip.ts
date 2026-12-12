import {
  IAutoMovieMotion,
  IAutoMoviePose,
  type IAutoMovieCreateDynamicActorExtendClip,
} from "@automovie/interface";

import {
  weightActorArmPose,
} from "../../actor-synthesis/weightActorArmPose";
import { prepareEase } from "../motion-sampling/prepareEase";
import { createDynamicActorPoseClip } from "./createDynamicActorPoseClip";

/**
 * Bake a moving arm goal with an easeInOut extension over the first half of a
 * positive second duration, then hold its sampled solved articulation. An
 * unresolved target sample returns null.
 */
export function createDynamicActorExtendClip(
  props: IAutoMovieCreateDynamicActorExtendClip.IProps,
): IAutoMovieMotion | null {
  const extended: number = props.duration * 0.5;
  const ease: (ratio: number) => number = prepareEase("easeInOut");
  return createDynamicActorPoseClip({
    ...props,
    landmarks: [extended],
    poseAt: (t: number): IAutoMoviePose | null => {
      const pose: IAutoMoviePose | null = props.poseAt(t);
      if (pose === null) return null;
      const weight: number = t >= extended ? 1 : ease(t / extended);
      return weightActorArmPose(props.skeleton, pose, weight);
    },
  });
}
