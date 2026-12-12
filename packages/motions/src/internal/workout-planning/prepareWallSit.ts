import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPhases,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanWorkout } from "../../exercise/AutoMovieMotionHumanWorkout";
import { STANDING_WORKOUT_CUTS } from "./standing-workout/STANDING_WORKOUT_CUTS";
import { standingWorkoutArms } from "./standing-workout/standingWorkoutArms";
import { standingWorkoutUpright } from "./standing-workout/standingWorkoutUpright";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** The wall sit's instants. */
type WallSitInstant = "start" | "enter" | "seated" | "release" | "end" | "relax";

/**
 * Plan a wall sit: from standing on planted feet with an upright wall behind,
 * the hips travel back and down over `enter` until the thighs are level over
 * upright shanks and the lower back bears on the wall at `seated`, hold
 * there, and rise back to standing from `release`, the feet kept throughout
 * (`AutoMovieMotionHumanBase.support`).
 *
 * The lower back lands on the wall's point nearest where it stands at entry
 * lowered by a thigh, the hips' drop from standing to a level thigh. The way
 * down and up each take 1.5 s and the hold 30 s when absent (provisional; the
 * historical workout table's wall sit).
 *
 * @param context The standing entry and the wall sit.
 * @returns The prepared wall sit.
 * Refuses `base` on a nonstanding or unplanted
 *   entry; `parameter` on a negative hold; `affordance` on `on` for a wall
 *   face that is not upright or does not face the sitter's back; and the
 *   support fit's refusals where the back cannot reach the wall from the
 *   planted feet.
 */
export function prepareWallSit(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanWorkout.IWallSit>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!entered.success) return entered;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return withContactWarnings(planted, entered);
  const { on, manner } = context.params;
  const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", context.params.hold ?? HOLD, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!hold.success) return withContactWarnings(hold, entered, planted);
  const targetFrame: ReturnType<typeof AutoMovieMotionHumanFrame.of> = AutoMovieMotionHumanFrame.of(context, { target: on });
  if (!targetFrame.success) return withContactWarnings(targetFrame, entered, planted, hold);
  const wall: IAutoMovieMotionFrameTarget = targetFrame.value;
  const faceFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, { target: wall })(0);
  if (!faceFrame.success) return withContactWarnings(faceFrame, entered, planted, hold, targetFrame);
  const face: IAutoMovieRigidTransform = faceFrame.value;
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(face.rotation, UP);
  const yaw: number = (context.entry.posture.yaw * Math.PI) / 180;
  const forward: IAutoMovieVector3 = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
  if (Math.abs(normal.y) > UPRIGHT || AutoMovieEngineVector3.dot(normal, forward) < FACING)
    return withContactWarnings(refuseHumanMotion({
      kind: "affordance",
      axis: "on",
      value: on,
      reason: "a wall sit needs an upright wall face behind the sitter, facing the way the sitter faces",
      fix: "name an upright face of a wall standing behind the sitter",
    }), entered, planted, hold, targetFrame, faceFrame);
  // Where the lower back stands at entry, lowered by the hips' drop to a
  // level thigh; the wall's point nearest it is where the back lands.
  const backFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "site", site: "lowerBack" },
  })(0);
  if (!backFrame.success) return withContactWarnings(backFrame, entered, planted, hold, targetFrame, faceFrame);
  const back: IAutoMovieVector3 = backFrame.value.position;
  const seat: IAutoMovieVector3 = { ...back, y: back.y - context.body.measure.thigh };
  const patch: ReturnType<typeof AutoMovieMotionHumanFrame.surfacePatch> = AutoMovieMotionHumanFrame.surfacePatch(context, {
    of: wall,
    placement: {
      type: "nearest",
      // The seat's projection onto the face lies no farther from the face's
      // centre than the seat does.
      radius: AutoMovieEngineVector3.distance(seat, face.position),
      toward: { type: "world", transform: { position: seat, rotation: IDENTITY } },
    },
    axis: "on",
  });
  if (!patch.success) return withContactWarnings(patch, entered, planted, hold, targetFrame, faceFrame, backFrame);
  const target: IAutoMovieMotionFrameTarget = patch.value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"enter" | "seated" | "release", "relax">> = AutoMovieMotionHumanPhases.sequenceResult<
    "enter" | "seated" | "release",
    "relax"
  >(context, {
    ...(manner === undefined ? {} : { manner }),
    names: { end: "relax" },
    phases: [
      { name: "enter", length: MOVE },
      { name: "seated", length: hold.value, still: true },
      { name: "release", length: MOVE },
    ],
  });
  if (!clock.success) return withContactWarnings(clock, entered, planted, hold, targetFrame, faceFrame, backFrame, patch);
  const phases: IAutoMovieMotionHumanPhases<WallSitInstant> = clock.value;
  const seated: IAutoMovieMotionHumanExerciseKey.IKey = standingWorkoutUpright({
    ...ARMS,
    ...legs("left"),
    ...legs("right"),
  });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.support<WallSitInstant>(context, {
      phases,
      contacts: [
        AutoMovieMotionHumanFoot.entryContact<WallSitInstant>(context, "left"),
        AutoMovieMotionHumanFoot.entryContact<WallSitInstant>(context, "right"),
        {
          effector: { type: "region", region: "lowerBack" },
          target,
          start: "seated",
          end: "release",
        } satisfies IAutoMovieMotionHumanBase.ISupportContact<WallSitInstant>,
      ],
      keys: [
        { time: "seated", posture: seated, stop: true },
        { time: "release", posture: seated, stop: true },
        { time: "relax", posture: standingWorkoutUpright(ARMS), stop: true },
      ],
      balance: "free",
      ends: "standing",
    }),
    parts: [],
    interrupts: STANDING_WORKOUT_CUTS,
  }), entered, planted, hold, targetFrame, faceFrame, backFrame, patch, clock);
}

/** Seconds held seated when no hold is given. */
const HOLD: number = 30;

/** Seconds of the way down and of the way up. */
const MOVE: number = 1.5;

/** The largest vertical share of an upright face's normal. */
const UPRIGHT: number = 1e-6;

/** The least cosine between the face's normal and the sitter's heading. */
const FACING: number = 0.99;

const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

/** The arms hanging a little open with soft elbows. */
const ARMS: IAutoMovieMotionHumanJoints.Angles = standingWorkoutArms([0, 5, 0], 5);

/** One leg seated: the thigh level ahead of the hip over an upright shank. */
function legs(side: AutoMovieHumanSide): IAutoMovieMotionHumanJoints.Angles {
  return {
    [`${side}UpperLeg`]: [90, 0, 0],
    [`${side}LowerLeg`]: [90, 0, 0],
    [`${side}Foot`]: [0, 0, 0],
  };
}
