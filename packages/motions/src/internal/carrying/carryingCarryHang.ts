import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import type { AutoMovieMotionHumanCarrying } from "../../carrying/AutoMovieMotionHumanCarrying";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * `AutoMovieMotionHumanCarrying.carryHang`: each named hand's grip socket goes to
 * its `hang` place, read on the posture beneath each second so it rides the
 * walk, over the performer's free transport of the farther hand's travel, and
 * holds there to `duration`, the props in the hands throughout.
 *
 * @param context The held props and the carry's seconds.
 * @returns The let-down, the hold and the carried props.
 */
export function carryingCarryHang(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanCarrying.IHang>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { params } = context;
  const sides: AutoMovieHumanSide[] = (["left", "right"] as const).filter(
    (side: AutoMovieHumanSide): boolean => params[side] !== undefined,
  );
  if (sides.length === 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "left",
      value: undefined,
      reason: "a hanging carry names no prop in either hand",
      fix: "name the prop the left or the right hand holds",
    }, context.offset);
  const goals: Readonly<Record<AutoMovieHumanSide, IAutoMovieMotionHumanEffectorGoal>> = {
    left: hang(context, "left"),
    right: hang(context, "right"),
  };
  // The hands let their loads down together, over the free transport of the
  // farther hand's travel (`AutoMovieMotionHumanVariation.transport`).
  const warnings: IAutoMovieMotionError[] = [];
  const errors: IAutoMovieMotionError[] = [];
  let distance: number = 0;
  for (const side of sides) {
    const measure: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> =
      AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: side === "left" ? "leftArm" : "rightArm",
        side,
        target: goals[side].target,
        effector: goals[side].effector,
      })(0);
    warnings.push(...(measure.warnings ?? []));
    if (!measure.success) errors.push(...measure.errors);
    else distance = Math.max(distance, measure.value.travel);
  }
  if (errors.length !== 0)
    return { success: false, value: null, errors, ...(warnings.length ? { warnings } : {}) };
  const travel: ReturnType<typeof AutoMovieMotionHumanVariation.transport> = AutoMovieMotionHumanVariation.transport(context, {
    distance,
    target: 0,
  });
  if (!travel.success) return withContactWarnings(travel, { warnings });
  const settle: number = travel.value.duration;
  const duration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "duration",
    params.duration,
    { kind: "range", minimum: settle, maximum: null, open: "minimum", unit: "s" },
  );
  if (!duration.success) return withContactWarnings(duration, { warnings }, travel);
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"settle" | "settled">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "settle", length: settle, fixed: true, event: false },
        { name: "settled", length: duration.value - settle, fixed: true },
      ],
    });
  if (!timed.success) return withContactWarnings(timed, { warnings }, travel, duration);
  const phases: IAutoMovieMotionHumanPhases<HangInstant> = timed.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: sides.flatMap(
      (side: AutoMovieHumanSide): IAutoMovieMotionHumanAuthoring.IPartOutcome[] => [
        AutoMovieMotionHumanReach.arm(context, {
          phases,
          side,
          stages: [
            { type: "goal", goal: goals[side], start: "settled", end: "end" },
          ],
          // The hand closes round the handle, as `carry`'s one-handed hold.
          shape: "fist",
          elbow: { type: "preset", preset: "hang" },
          // Over the walk, the arm alone lets the load down: the walk keeps
          // the root and the trunk.
          recourse: [],
        }),
        AutoMovieMotionHumanCustody.prepareCarry(context, {
          phases,
          prop: params[side]!,
          sides: [side],
          start: "start",
          end: "end",
        }),
      ],
    ),
    interrupts: INTERRUPTS,
    overlay: true,
    decisive: "settled",
  }), { warnings }, travel, duration, timed);
}

/**
 * One hand's hanging place: its grip socket at the `hang` place, an arm
 * hanging straight from its shoulder just clear of the thigh. The load pulls
 * the arm straight, so the goal takes the arm's whole length, and a hanging
 * load swings a little about where it hangs: anywhere within half a hand of
 * it, as `carry`'s one-handed hold allows.
 */
function hang(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
): IAutoMovieMotionHumanEffectorGoal {
  return {
    effector: { type: "hand", side, surface: "grip" },
    target: { type: "place", name: "hang", side },
    margin: { type: "share", share: 1 },
    tolerance: {
      position: {
        type: "ball",
        radius: context.body.measure.handBreadth / 2,
      },
    },
  };
}

/** The arms may be taken over at any time. */
const INTERRUPTS: IAutoMovieMotionHumanActionLaw["interrupts"] = {
  any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
};

/** The carry's instants. */
type HangInstant = "start" | "settle" | "settled" | "end";
