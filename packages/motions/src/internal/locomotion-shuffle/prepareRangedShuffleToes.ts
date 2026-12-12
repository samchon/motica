import { type AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMovieMotionHumanPreparedLimb,
} from "@automovie/interface";

import { humanFootPitch } from "../foot-support/humanFootPitch";
import {
  prepareReadPreparedRotation,
} from "../prepared-track-sampling/prepareReadPreparedRotation";
import { prepareHumanJointTrack } from "../prepared-tracks/prepareHumanJointTrack";
import { ZERO_TUPLE } from "../reference-frames/ZERO_TUPLE";

/**
 * Extend the toes by the foot's heel rise about the toe joint: the pitch the
 * foot would have flat, less the pitch its track turns it to, so the toes lie
 * on the floor while the heel is up (a ranged swing's push-off, a pivot on its
 * ball).
 * Parameter context: The action's context, whose entry gives the toes' angles.
 * Parameter flat: The foot's flat pitch by second, degrees, positive toes up.
 * Parameter risen: The leg's track, whose rotation keys the toes follow.
 * Returns: The toes' joint track.
 */
export function prepareRangedShuffleToes(
  context: IAutoMovieMotionHumanActionContext,
  flat: (time: number) => number,
  risen: IAutoMovieMotionHumanPreparedLimb,
): IAutoMovieMotionHumanPreparedJoint {
  const bone: "leftToes" | "rightToes" = risen.limb === "leftLeg"
    ? "leftToes"
    : "rightToes";
  const [flexion, abduction, twist] = context.entry.posture.joints[bone] ?? ZERO_TUPLE;
  const angled: ReturnType<typeof prepareReadPreparedRotation> = prepareReadPreparedRotation(
    risen.rotation,
  );
  return prepareHumanJointTrack({
    start: risen.start,
    end: risen.end,
    bone,
    blend: "replace",
    angles: risen.rotation.times.map(
      (time: number): AutoMovieEngineMotionKeyCurve.IVectorKey => {
        const extension: number = Math.max(
          0,
          flat(time) - humanFootPitch(angled(time)),
        );
        return {
          type: extension === 0 ? "stop" : "pass",
          time,
          value: { x: flexion + extension, y: abduction, z: twist },
        };
      },
    ),
  });
}
