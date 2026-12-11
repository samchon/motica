import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionInfluence,
} from "@automovie/interface";

import { prepareInfluenceKeyWeight } from "../trunk-authoring/prepareInfluenceKeyWeight";

import type { HumanTrunkPoseKneeAtShare } from "../trunk-pose/HumanTrunkPoseKneeAtShare";

/**
 * A crouch by a knee's flexion: the ankle and the pelvis each reach their peak
 * early in the descent and hold it, and the knee, the hips and the spine take
 * the whole of it. The ascent plays the descent reversed: the ankle and the
 * pelvis keep their peak until the last share of the fall their peak share
 * names, so the shank stays tilted over lifted heels until the body nears
 * upright, as it was when the descent left upright.
 */
export function prepareHumanTrunkCrouchBend(
  influence: IAutoMovieMotionInfluence,
  peaks: { ankle: number; pelvis: number },
  pitch: number,
  atShare: HumanTrunkPoseKneeAtShare,
): (
  posture: IAutoMovieMotionHumanPosture,
  t: number,
) => IAutoMovieMotionHumanPosture {
  const ankle: IAutoMovieMotionInfluence = {
    ...influence,
    rise: influence.rise * peaks.ankle,
    fall: influence.fall * peaks.ankle,
  };
  const pelvis: IAutoMovieMotionInfluence = {
    ...influence,
    rise: influence.rise * peaks.pelvis,
    fall: influence.fall * peaks.pelvis,
  };
  const kneeWeight: (t: number) => number =
    prepareInfluenceKeyWeight(influence);
  const ankleWeight: (t: number) => number =
    prepareInfluenceKeyWeight(ankle);
  const pelvisWeight: (t: number) => number =
    prepareInfluenceKeyWeight(pelvis);
  return (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieMotionHumanPosture =>
    atShare(posture, {
      knee: kneeWeight(t),
      ankle: ankleWeight(t),
      pelvis: pelvisWeight(t),
    })(pitch);
}
