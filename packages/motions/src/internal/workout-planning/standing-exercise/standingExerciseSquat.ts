import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanJoints,
} from "@automovie/interface";

import { AutoMovieMotionHumanFoot } from "../../../authoring/AutoMovieMotionHumanFoot";
import { prepareHumanRangeLimit } from "../../reach-range/prepareHumanRangeLimit";
import { STANDING_WORKOUT_BOTH_FEET } from "../standing-workout/STANDING_WORKOUT_BOTH_FEET";
import { standingWorkoutArms } from "../standing-workout/standingWorkoutArms";
import { standingWorkoutLegs } from "../standing-workout/standingWorkoutLegs";
import { standingWorkoutPitched } from "../standing-workout/standingWorkoutPitched";
import { standingWorkoutUpright } from "../standing-workout/standingWorkoutUpright";
import type { IStandingExerciseRow } from "./IStandingExerciseRow";

/**
 * The bodyweight squat's repetition: down over both planted feet until the
 * thighs stand 60, 45 or 0 degrees above the horizontal (quarter, half,
 * parallel), the shanks leaning 15, 25 or 35 degrees forward and the trunk
 * pitching 15, 25 or 40, the arms rising ahead to counter the hips' travel
 * back. The pelvis tilts with the trunk while the hip has flexion left and
 * the lumbar spine flexes the rest; the legs keep the stance's turn-out, the
 * knees tracking over the toes, and each repetition rises back into the
 * stance (ACSM's Guidelines, 11th ed.; the contract's provisional angles).
 *
 * @param context The standing entry and the squat.
 * @param tempo The spans.
 * @param top Seconds paused on top.
 * @returns The row.
 */
export function standingExerciseSquat(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  tempo: IAutoMovieMotionHumanExercise.ITempo,
  top: number,
): IStandingExerciseRow {
  const depth: ISquatDepth = SQUAT_DEPTHS[context.params.depth ?? "parallel"];
  // The thigh's angle from the vertical in the world; the body's pitch
  // carries the legs, so each joint is its world angle less the one above.
  const thigh: number = 90 - depth.thigh;
  // The pelvis tilts with the trunk only while the hip has flexion left; past
  // its limit the lumbar spine flexes the rest of the lean, as a deep squat's
  // pelvis tucks under at the bottom.
  const pelvis: number = Math.min(depth.trunk, HIP_FLEXION - thigh);
  // The legs keep the stance's turn-out, so the knees track over the toes,
  // and the key bends them in their sagittal planes only.
  const stance: IAutoMovieMotionHumanJoints.Angles = context.entry.posture.joints;
  const bend = (angles: IAutoMovieMotionHumanJoints.Angles): IAutoMovieMotionHumanJoints.Angles =>
    Object.fromEntries(
      Object.entries(angles).map(([bone, [flexion]]) => {
        const [, abduction, twist] = stance[bone as keyof typeof stance] ?? [0, 0, 0];
        return [bone, [flexion, abduction, twist]];
      }),
    );
  const bottom: IAutoMovieMotionHumanExerciseKey.IKey = standingWorkoutPitched(
    pelvis,
    -depth.trunk / 2,
    {
      ...bend({
        spine: [(stance.spine?.[0] ?? 0) + depth.trunk - pelvis, 0, 0],
        ...standingWorkoutLegs(thigh + pelvis, thigh + depth.shank, depth.shank),
      }),
      // The arms reach level ahead: the pitch already lays a hanging arm
      // back by the trunk's angle, so the shoulder flexes past a right angle
      // by as much.
      ...standingWorkoutArms([90 + depth.trunk, 5, 0], 5),
    },
  );
  return {
    steps: [
      {
        leave: "eccentricStart",
        arrive: "bottom",
        seconds: tempo.eccentricDuration,
        hold: tempo.bottomPauseDuration,
        key: bottom,
      },
      {
        leave: "concentricStart",
        arrive: "top",
        seconds: tempo.concentricDuration,
        hold: top,
        key: standingWorkoutUpright(standingWorkoutArms([0, 5, 0], 5)),
      },
    ],
    contacts: STANDING_WORKOUT_BOTH_FEET.map((side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.ISupportContact<string> =>
      AutoMovieMotionHumanFoot.entryContact<string>(context, side),
    ),
    balance: "free",
  };
}

/** A squat depth's thigh above the horizontal, shank lean and trunk pitch, degrees. */
interface ISquatDepth {
  thigh: number;
  shank: number;
  trunk: number;
}

/** The contract's provisional squat depths. */
const SQUAT_DEPTHS: Readonly<Record<IAutoMovieMotionHumanExercise.Depth, ISquatDepth>> = {
  quarter: { thigh: 60, shank: 15, trunk: 15 },
  half: { thigh: 45, shank: 25, trunk: 25 },
  parallel: { thigh: 0, shank: 35, trunk: 40 },
};

/** The hip's flexion limit, degrees. */
const HIP_FLEXION: number = prepareHumanRangeLimit("leftUpperLeg")("flexion")!;
