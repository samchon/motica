import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import type { ISprintStartPrimitives } from "./ISprintStartPrimitives";

/** Prepare the trunk and limb writes for the set and first drive. */
export function athleticsSetPrimitives(
  prepared: ISprintStartPrimitives,
): IAutoMovieMotionHumanPrimitive[] {
  const {
    clock,
    into,
    drive,
    pitchDelta,
    target,
    flexed,
    hipsAt,
    push,
    hipsRest,
    extent,
  }: ISprintStartPrimitives = prepared;
  // The trunk rises off the set over the drive by a quarter of its set pitch
  // and a fifth of its flexion, each sized by the manner's extent.
  const pitchDrive: number = 0.25 * target.pitch * extent;
  const unfold: number = 0.2 * extent;
  return [
    {
      channels: ["root", "trunk"],
      reads: ["root", "trunk"],
      start: 0,
      end: clock.end,
      write: (
        posture: IAutoMovieMotionHumanPosture,
        t: number,
      ): IAutoMovieMotionHumanPosture => {
        const w: number = into(t);
        const d: number = drive(t);
        const flexion: number = w - unfold * d * d;
        // The spine's share of the trunk's tilt comes in with the pelvis's.
        const pitched: IAutoMovieMotionHumanPosture = {
          ...posture,
          pitch: posture.pitch + pitchDelta * w - pitchDrive * d * d,
          joints: {
            ...posture.joints,
            spine: flexed.spine(posture.joints, flexion),
            chest: flexed.chest(posture.joints, flexion),
          },
        };
        const hips: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          hipsAt(w),
          AutoMovieEngineVector3.scale(push, d * d),
        );
        return {
          ...pitched,
          root: AutoMovieEngineVector3.subtract(
            hips,
            AutoMovieEngineQuaternion.rotateVector(
              humanPostureHeading(pitched),
              hipsRest,
            ),
          ),
        };
      },
    },
  ];
}
