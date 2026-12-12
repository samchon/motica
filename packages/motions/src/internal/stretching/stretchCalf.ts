import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanStretch,
} from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../../authoring/AutoMovieMotionHumanLimits";
import { standingWorkoutArms } from "../workout-planning/standing-workout/standingWorkoutArms";
import { standingWorkoutUpright } from "../workout-planning/standing-workout/standingWorkoutUpright";
import { stretchStance } from "./stretchStance";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The standing calf stretch: the weight shifts over the other foot from
 * `enter`, the stretched side's foot steps straight back into a split stance
 * from `lift` and lands at `landed`; from there the hips travel forward over a
 * bending front knee until the straight rear leg leans forward by the depth's
 * share of that ankle's dorsiflexion range, the heel kept down, at
 * `reachEnd`; the hold follows, and from `release` the hips travel back, from
 * `gathered` the foot steps forward beside the other, landing at `returned`,
 * and from `settled` the act stands on both feet (`stretchStance`).
 *
 * The stance is the closed form of two legs from one hip over flat feet: the
 * rear leg straight, of length `L` (thigh and shank), leans by `θ`, so the
 * hips stand `L sin θ` ahead of the rear ankle and `L cos θ` above it; the
 * front shank stands upright, so its thigh spans the rest, and the stride is
 * `L sin θ + sqrt(thigh² − (L cos θ − shank)²)`. Landed, both legs are
 * straight and lean by `asin(stride / 2L)`. Where a lean passes the depth's
 * share of the rear hip's extension range, the trunk tips forward by the
 * rest, continuing the rear leg's line, and the front hip flexes by as much
 * (ACSM's Guidelines, 11th ed., the stance).
 *
 * @param context The standing entry and the stretch.
 * @param props The entry seconds, the hold, the depth's share of the range
 *   and the defaults read for them.
 * @returns The prepared stretch.
 */
export function stretchCalf(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStretch.IParams>,
  props: {
    enter: number;
    hold: number;
    share: number;
    uses: readonly IAutoMovieMotionHumanDefault.IUse[];
  },
): ReturnType<typeof stretchStance> {
  const rear: AutoMovieHumanSide = context.params.side ?? "right";
  const front: AutoMovieHumanSide = rear === "right" ? "left" : "right";
  const { thigh, shank } = context.body.measure;
  const leg: number = thigh + shank;
  const limits: IAutoMovieMotionHumanLimits = AutoMovieMotionHumanLimits.of(context);
  const range: number | undefined = limits.joints[`${rear}Foot`]?.flexion.maximum;
  if (range === undefined || !Number.isFinite(range) || range <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "kind",
      value: "calf",
      reason: `this body's ${rear} ankle has no measured dorsiflexion range to stretch into`,
      fix: "stretch a side whose ankle range the body measures",
    });
  // The rear hip's extension room; a hip the body leaves free bounds nothing.
  const reach: number | undefined = limits.joints[`${rear}UpperLeg`]?.flexion.minimum;
  const extension: number =
    reach === undefined || !Number.isFinite(reach)
      ? Infinity
      : props.share * Math.max(0, -reach);
  const lean: number = props.share * range;
  const radians: number = (lean * Math.PI) / 180;
  const stride: number =
    leg * Math.sin(radians) +
    Math.sqrt(thigh ** 2 - (leg * Math.cos(radians) - shank) ** 2);
  const knee: number =
    (Math.asin((stride - leg * Math.sin(radians)) / thigh) * 180) / Math.PI;
  const straddle: number = (Math.asin(stride / (2 * leg)) * 180) / Math.PI;
  const arms: IAutoMovieMotionHumanJoints.Angles = standingWorkoutArms([0, 5, 0], 5);
  function stance(
    rearLean: number,
    frontThigh: number,
    frontKnee: number,
    frontAnkle: number,
  ): IAutoMovieMotionHumanExerciseKey.IKey {
    const pitch: number = Math.max(0, rearLean - extension);
    return {
      yaw: 0,
      pitch,
      roll: 0,
      lift: 0,
      joints: {
        ...arms,
        [`${rear}UpperLeg`]: [pitch - rearLean, 0, 0],
        [`${rear}LowerLeg`]: [0, 0, 0],
        [`${rear}Foot`]: [rearLean, 0, 0],
        [`${front}UpperLeg`]: [frontThigh + pitch, 0, 0],
        [`${front}LowerLeg`]: [frontKnee, 0, 0],
        [`${front}Foot`]: [frontAnkle, 0, 0],
      },
    };
  }
  return stretchStance(context, {
    moving: rear,
    stride,
    turn: 0,
    planted: stance(straddle, straddle, 0, -straddle),
    stretched: stance(lean, knee, knee, 0),
    standing: standingWorkoutUpright(arms),
    enter: props.enter,
    hold: props.hold,
    uses: props.uses,
  });
}
