import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_TRUNK_POSE_RHYTHM } from "../compose/HUMAN_TRUNK_POSE_RHYTHM";
import { prepareHumanTrunkPoseBendRoom } from "../trunk-pose/prepareHumanTrunkPoseBendRoom";
import { prepareHumanTrunkPosePelvisRoom } from "../trunk-pose/prepareHumanTrunkPosePelvisRoom";
import type { IAuthoredHumanTrunkAnkle } from "./IAuthoredHumanTrunkAnkle";
import type { IAuthoredHumanTrunkLean } from "./IAuthoredHumanTrunkLean";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a stated lean the share's joints cannot take at its peak from the
 * posture at the window's opening: the spine's room on each axis, the spine's
 * room left after the pelvis's rhythm share, or the hips' flexion room.
 */
export function admitHumanTrunkLean(
  body: IAutoMovieMotionHumanActionContext["body"],
  opening: IAutoMovieMotionHumanPosture,
  props: IAuthoredHumanTrunkLean,
  azimuth: number,
  filmTime?: number,
): IAutoMovieResult<null, IAutoMovieMotionError, null> {
  const radians: number = (azimuth * Math.PI) / 180;
  const cosine: number = Math.cos(radians);
  const sine: number = Math.sin(radians);
  const asked: number = props.angle * props.influence.peak;
  // The largest angle along this direction each axis allows.
  let largest: number = Infinity;
  if (props.share === "ankles") {
    // A tip about the planted ankles dorsiflexes both (forward) or plantar
    // flexes them (backward) by its part along the facing: the room is the
    // least either ankle has left that way from the opening posture.
    const feet: readonly IAuthoredHumanTrunkAnkle[] = [
      { range: props.ankle.left, now: opening.joints.leftFoot?.[0] ?? 0 },
      { range: props.ankle.right, now: opening.joints.rightFoot?.[0] ?? 0 },
    ];
    if (Math.abs(cosine) > 0)
      for (const { range, now } of feet) {
        if (range === undefined) continue;
        const room: number =
          cosine > 0 ? range.maximum - now : now - range.minimum;
        largest = Math.min(largest, Math.max(0, room) / Math.abs(cosine));
      }
  } else if (props.share === "spine") {
    if (Math.abs(cosine) > 0)
      largest = Math.min(
        largest,
        prepareHumanTrunkPoseBendRoom(body, 0, props.weights)(
          opening,
          Math.sign(cosine),
        ) / Math.abs(cosine),
      );
    if (Math.abs(sine) > 0)
      largest = Math.min(
        largest,
        prepareHumanTrunkPoseBendRoom(body, 1, props.weights)(
          opening,
          Math.sign(sine),
        ) / Math.abs(sine),
      );
  } else if (cosine > 0) {
    const pelvis: number = prepareHumanTrunkPosePelvisRoom(body)(opening);
    if (props.share === "hips") largest = pelvis / cosine;
    else {
      // The rhythm gives the pelvis 0.64 of a forward lean up to its room
      // and the spine the rest: the spine fills first while the pelvis's
      // share fits its room, and takes everything beyond the room after.
      const spine: number = prepareHumanTrunkPoseBendRoom(
        body,
        0,
        props.weights,
      )(opening, 1);
      const rhythm: number = HUMAN_TRUNK_POSE_RHYTHM.pelvis;
      largest =
        (spine / (1 - rhythm) <= pelvis / rhythm
          ? spine / (1 - rhythm)
          : spine + pelvis) / cosine;
    }
  }
  if (asked > largest + 1e-12)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "angle",
      value: props.angle,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: largest / props.influence.peak,
        unit: "degrees",
        open: "minimum",
      },
      reason: `the ${props.share} share takes ${largest.toFixed(1)} degrees of lean that way from where the trunk stands, short of the ${asked.toFixed(1)} asked`,
      fix: "lean less, or share the lean with the hips",
    }, filmTime);
  return { success: true, value: null };
}
