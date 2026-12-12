import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanJoints,
} from "@automovie/interface";

import { AutoMovieMotionHumanFoot } from "../../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanLimits } from "../../../authoring/AutoMovieMotionHumanLimits";
import { standingWorkoutArms } from "../standing-workout/standingWorkoutArms";
import { standingWorkoutUpright } from "../standing-workout/standingWorkoutUpright";
import type { IStandingExerciseStride } from "./IStandingExerciseStride";

/**
 * The split stance of a forward lunge led by one foot: where the lead foot
 * lands and the keys standing, straddling the step and at the bottom.
 *
 * The lead foot lands a thigh and a shank ahead of its entry place, so the
 * hips stand a thigh behind it when the lead thigh is level over an upright
 * shank and the trailing thigh hangs under its hip at the bottom, that leg's
 * shank level behind it on a foot stood on its ball with the ankle at the
 * performer's dorsiflexion range (the contract's geometry). Landed, the legs
 * straddle the step with the hips still high.
 *
 * @param context The standing entry.
 * @param lead The foot that steps ahead.
 * @returns The lead's footprint and the stance's keys.
 */
export function standingExerciseStride(
  context: IAutoMovieMotionHumanActionContext,
  lead: AutoMovieHumanSide,
): IStandingExerciseStride {
  const trail: AutoMovieHumanSide = lead === "right" ? "left" : "right";
  const { thigh, shank, shoulderHalfWidth } = context.body.measure;
  // The lead footprint, a thigh and a shank ahead of its entry place, in the
  // pattern's shoulder widths.
  const step: IAutoMovieMotionHumanBase.IFootfall<string> =
    AutoMovieMotionHumanFoot.pattern<string>(context, {
      lead,
      pattern: [[true, 0, (thigh + shank) / (2 * shoulderHalfWidth)]],
      windows: [{ leave: "start", time: "end" }],
      clearance: 0,
    }).steps[0]!;
  const dorsiflexion: number =
    AutoMovieMotionHumanLimits.of(context).joints[`${trail}Foot`]?.flexion
      .maximum ?? 0;
  return {
    lead,
    trail,
    step,
    standing: standingWorkoutUpright(ARMS),
    planted: standingWorkoutUpright({
      ...ARMS,
      [`${lead}UpperLeg`]: [30, 0, 0],
      [`${lead}LowerLeg`]: [15, 0, 0],
      [`${trail}UpperLeg`]: [-20, 0, 0],
      [`${trail}LowerLeg`]: [20, 0, 0],
    }),
    bottom: standingWorkoutUpright({
      ...ARMS,
      [`${lead}UpperLeg`]: [90, 0, 0],
      [`${lead}LowerLeg`]: [90, 0, 0],
      [`${lead}Foot`]: [0, 0, 0],
      [`${trail}UpperLeg`]: [0, 0, 0],
      [`${trail}LowerLeg`]: [90, 0, 0],
      [`${trail}Foot`]: [dorsiflexion, 0, 0],
    }),
  };
}

/** The arms hanging a little open with soft elbows. */
const ARMS: IAutoMovieMotionHumanJoints.Angles = standingWorkoutArms([0, 5, 0], 5);
