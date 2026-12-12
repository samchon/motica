import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanSelfAction,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionManner,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanRepeat } from "../../authoring/AutoMovieMotionHumanRepeat";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { locatePhaseFailure } from "../phase-clock/locatePhaseFailure";
import { prepareAuthoredHumanPhaseSequenceResult } from "../phase-clock/prepareAuthoredHumanPhaseSequenceResult";
import { RECOVERY_CUTS } from "./RECOVERY_CUTS";
import { ROLL_BONES } from "./ROLL_BONES";
import type { IHumanSelfActionPlace } from "./self-action/IHumanSelfActionPlace";
import type { IHumanSelfActionRaise } from "./self-action/IHumanSelfActionRaise";
import { SELF_ACTION_RAISES } from "./self-action/SELF_ACTION_RAISES";
import { selfActionGoal } from "./self-action/selfActionGoal";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/**
 * A whole-body self action while standing (`IAutoMovieMotionHumanSelfAction`).
 *
 * A neck or shoulder roll circles its joints over the entry posture: each
 * orbit uses a quarter of the default clinical flexion and abduction ranges,
 * the historical self action's provisional excursion, two one-second orbits
 * by default, their peaks varied by the repeat command inside the roll window.
 *
 * A stretch, a victory and a fist pump raise the arm to a place by its own
 * shoulder (`SELF_ACTION_RAISES`) over the free-space transport of the hand's
 * travel at the performer's skill, hold it, and lower it in the same time; the
 * two arms of a stretch or a victory are planned together, each on its own
 * side, and sweep up and down through the arm held level at the shoulder's
 * height halfway. The stretch rises and comes down each over a share of a
 * yawn's length (the defaults keys `selfAction.yawnRise` and
 * `selfAction.yawn`), or the transport when longer, and holds for the rest, at
 * least the brief pause; victory holds its
 * fists for the long pause; the pump's fist drops a fifth of the arm, scaled by
 * the manner's extent, and rises again `count` times, one beat each, on the
 * dominant hand unless `hand` names one. A cut to stand or gesture opens at
 * recovery.
 *
 * @param context The entry posture and the selected action.
 * @returns The window, stroke cues and recovery cut, or the findings from
 *   admitting the count, timing, orbit or reach.
 */
export function planHumanSelfAction(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSelfAction.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { kind, manner }: IAutoMovieMotionHumanSelfAction.IParams = context.params;
  const rolling: boolean = kind === "neckRoll" || kind === "shoulderRoll";
  const pump: boolean = kind === "fistPump";
  const count: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", context.params.count ?? (rolling ? 2 : pump ? 3 : 1), {
    kind: "range", minimum: 1, maximum: null, unit: "", whole: true,
  });
  if (!count.success) return count;
  if (kind === "neckRoll" || kind === "shoulderRoll")
    return roll(context, kind, manner, count.value);
  return raise(context, SELF_ACTION_RAISES[kind], pump, count.value);
}

/** A roll's instants. */
type SelfInstant =
  | "start"
  | "prepare"
  | "strokeStart"
  | "strokeEnd"
  | "recover"
  | "end";

/** A raise's instants: a roll's, and the swept arm's vias up and down. */
type RaiseInstant = SelfInstant | "lift" | "lower";

function roll(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSelfAction.IParams>,
  kind: "neckRoll" | "shoulderRoll",
  manner: IAutoMovieMotionManner | undefined,
  count: number,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    Exclude<SelfInstant, "start" | "end">
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(manner === undefined ? {} : { manner }),
      phases: [
        { name: "prepare", length: 0.4, event: false },
        { name: "strokeStart", length: count },
        { name: "strokeEnd", length: 0.15, still: true },
        { name: "recover", length: 0.4 },
      ],
    });
  if (!timed.success) return timed;
  const phases: IAutoMovieMotionHumanPhases<SelfInstant> = timed.value;
  const orbit: ReturnType<typeof AutoMovieMotionHumanRepeat.jointOrbit> = AutoMovieMotionHumanRepeat.jointOrbit({
    bones: ROLL_BONES[kind],
    flexion: 0.25,
    abduction: 0.25,
  });
  if (!orbit.success) return withContactWarnings(orbit, timed);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    family: "selfAction",
    decisive: "strokeStart",
    interrupts: RECOVERY_CUTS,
    overlay: true,
    parts: [
      AutoMovieMotionHumanRepeat.of(context, {
        phases,
        count,
        start: "strokeStart",
        end: "strokeEnd",
        events: "rollPeak",
        stroke: orbit.value,
      }),
    ],
  }), timed, orbit);
}

function raise(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSelfAction.IParams>,
  raised: IHumanSelfActionRaise,
  pump: boolean,
  count: number,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanSelfAction.IParams = context.params;
  const sides: readonly AutoMovieHumanSide[] = raised.both
    ? ["left", "right"]
    : [AutoMovieMotionHumanDominance.hand(context, p.hand)];
  const goal = (
    side: AutoMovieHumanSide,
    place: IHumanSelfActionPlace,
    drop: number,
  ): IAutoMovieMotionHumanEffectorGoal =>
    selfActionGoal(context, side, place, raised.surface, drop);
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  let travel: number = 0;
  for (const side of sides) {
    const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> =
      AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: `${side}Arm`,
        side,
        target: goal(side, raised.place, 0).target,
        effector: { type: "hand", side, surface: raised.surface },
      })(0);
    warnings.push(...(measured.warnings ?? []));
    if (measured.success) travel = Math.max(travel, measured.value.travel);
    else errors.push(...measured.errors);
  }
  if (errors.length !== 0) return { success: false, value: null, errors, warnings };
  const travelled: ReturnType<typeof AutoMovieMotionHumanVariation.transport> =
    AutoMovieMotionHumanVariation.transport(context, { distance: travel, target: 0 });
  if (!travelled.success) return withContactWarnings(travelled, { warnings });
  const rise: IAutoMovieMotionHumanVariation.IAccurate = travelled.value;
  // A yawn's stretch rises and comes down languidly, each over a share of the
  // yawn unless the skill's transport is longer, and holds for the rest.
  const yawn: readonly IAutoMovieMotionHumanDefault.IValued[] =
    raised.shape === "flat"
      ? [
          AutoMovieMotionHumanDefaults.value(context, {
            key: "selfAction.yawn",
          }),
          AutoMovieMotionHumanDefaults.value(context, {
            key: "selfAction.yawnRise",
          }),
        ]
      : [];
  const whole: number | null =
    yawn.length === 0 ? null : (yawn[0]!.value as number);
  const lift: number =
    whole === null
      ? rise.duration
      : Math.max(rise.duration, whole * (yawn[1]!.value as number));
  const stroke: number = pump
    ? count * AutoMovieMotionHumanPhases.pause("beat")
    : whole !== null
      ? Math.max(AutoMovieMotionHumanPhases.pause("brief"), whole - 2 * lift)
      : AutoMovieMotionHumanPhases.pause("long");
  // A swept arm passes its via halfway up and halfway down.
  const via: IHumanSelfActionPlace | null = raised.via;
  const leg: number = via === null ? lift : lift / 2;
  const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, p.manner);
  if (!manner.success)
    return withContactWarnings(locatePhaseFailure(context, manner), { warnings }, travelled);
  const timed: ReturnType<typeof prepareAuthoredHumanPhaseSequenceResult<Exclude<RaiseInstant, "start" | "end">>> =
    prepareAuthoredHumanPhaseSequenceResult<Exclude<RaiseInstant, "start" | "end">>(
      context,
      {
        phases: [
          { name: "prepare", length: leg, event: false },
          ...(via === null
            ? []
            : [{ name: "lift" as const, length: leg, event: false }]),
          { name: "strokeStart", length: stroke, still: !pump },
          {
            name: "strokeEnd",
            length: AutoMovieMotionHumanPhases.pause("brief"),
            still: true,
          },
          { name: "recover", length: leg },
          ...(via === null
            ? []
            : [{ name: "lower" as const, length: leg, event: false }]),
        ],
      },
      manner,
    );
  if (!timed.success) return withContactWarnings(timed, { warnings }, travelled);
  const phases: IAutoMovieMotionHumanPhases<RaiseInstant> = timed.value;
  const drop: number = 0.2 * manner.value.extent;
  const arm = (
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanReach.IArm<RaiseInstant> => {
    const top: IAutoMovieMotionHumanEffectorGoal = goal(side, raised.place, 0);
    const swept: IAutoMovieMotionHumanEffectorGoal | null =
      via === null ? null : goal(side, via, 0);
    return {
      phases,
      side,
      shape: raised.shape,
      // The elbow hangs as the arm swings up in front: bent, it points down,
      // never out to the side as a hand on the hip holds it.
      elbow: { type: "preset", preset: "hang" },
      stages: pump
        ? [
            {
              type: "stroke",
              stroke: {
                type: "between",
                from: top,
                to: goal(side, raised.place, drop),
              },
              count,
              start: "strokeStart",
              end: "strokeEnd",
              events: "pump",
            },
            // The fist ends each pump on the top and holds it to the recovery.
            { type: "goal", goal: top, start: "recover" },
          ]
        : [
            ...(swept === null
              ? []
              : [{ type: "goal" as const, goal: swept, start: "lift" as const }]),
            { type: "goal", goal: top, start: "strokeStart", end: "recover" },
            ...(swept === null
              ? []
              : [{ type: "goal" as const, goal: swept, start: "lower" as const }]),
          ],
      back: "end",
    };
  };
  const reached: ReturnType<typeof AutoMovieMotionHumanReach.both> = raised.both
    ? AutoMovieMotionHumanReach.both(context, {
        left: arm("left"),
        right: arm("right"),
      })
    : AutoMovieMotionHumanReach.arm(context, arm(sides[0]!));
  const part: IAutoMovieMotionHumanPreparedPart | null = reached.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    family: "selfAction",
    decisive: "strokeStart",
    interrupts: RECOVERY_CUTS,
    overlay: true,
    parts: [
      part === null ? reached : {
        ...reached,
        value: {
          ...part,
          defaults: [
            ...part.defaults,
            ...yawn.map((valued: IAutoMovieMotionHumanDefault.IValued): IAutoMovieMotionHumanDefault.IValued["use"] => valued.use),
          ],
          variations: [...part.variations, ...rise.uses],
        },
      },
    ],
  }), { warnings }, travelled, timed);
}
