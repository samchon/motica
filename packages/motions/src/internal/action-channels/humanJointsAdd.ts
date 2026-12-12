import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
} from "@automovie/interface";

import { ZERO_TUPLE } from "../reference-frames/ZERO_TUPLE";
import { humanChannelCovers } from "./humanChannelCovers";
import { createHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";

/**
 * Angles added to the joints a posture holds.
 * Parameter props: The channels, the window and the angles.
 * Returns: The primitive. Its write refuses, at a second when an angle is
 * given for a bone outside the channels.
 */
export function humanJointsAdd(
  props: IAutoMovieMotionHumanJoints.IAdd,
): IAutoMovieMotionHumanPrimitive {
  const channels: IAutoMovieMotionHumanJoints.IAdd["channels"] =
    props.channels;
  return {
    channels,
    reads: channels,
    start: props.start,
    end: props.end,
    write: (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
    ): IAutoMovieMotionHumanPosture => {
      const joints: IAutoMovieMotionHumanPosture["joints"] = {
        ...posture.joints,
      };
      for (const [bone, more] of Object.entries(props.delta(t)) as [
        AutoMovieHumanoidBone,
        readonly [number, number, number],
      ][]) {
        if (!humanChannelCovers(channels, bone))
          throw createHumanMotionAbort({
            kind: "parameter",
            axis: "delta",
            value: bone,
            reason: `a joint primitive writes ${bone} outside its channels at ${t} s`,
            fix: "write only the bones of the primitive's channels",
          });
        const was: readonly [number, number, number] =
          joints[bone] ?? ZERO_TUPLE;
        joints[bone] = [was[0] + more[0], was[1] + more[1], was[2] + more[2]];
      }
      return { ...posture, joints };
    },
  };
}
