import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionLaw,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanBallSport,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { joinHumanParts } from "../part-composition/joinHumanParts";

/**
 * The dribbling palm's attitude along the root frame: its outward normal (`+Y`)
 * turned down and the fingers (`+Z`) kept ahead, a half turn about `+Z`.
 */
const DOWN = { x: 0, y: 0, z: 1, w: 0 } as const;

/**
 * The dribble's cuts: once the last rebound is held, into standing, a walk, a
 * run, a pass or another dribble.
 */
const DRIBBLE_INTERRUPTS: IAutoMovieMotionHumanActionLaw["interrupts"] =
  defineHumanCuts({
    rows: (["stand", "walk", "run", "ballSport", "chestPass", "dribble"] as const).map(
      (target) => ({
        target,
        window: { start: "held", end: 1 },
        blend: "smooth" as const,
      }),
    ),
  });

/**
 * Prepare a basketball dribble: the held ball pushed from the palm's place
 * `count` times, each rebound taken back there and pushed again, standing or
 * over a ground-level carrier.
 *
 * @param context The occurrence, with the ball, hand, count, cadence, contact,
 *   palm place and stroke bound.
 * @returns The prepared dribble with `release1` decisive, or `base` on `over` for a carrier on a
 *   prop; `base` on `base` for a standing dribble not entered standing;
 *   `affordance` on `ball` when the hand does not hold it; `parameter` on
 *   `hand` when the other hand holds it too, on `count`, `period`, `contact`
 *   and `stroke` out of their ranges; the reach's and the launch's refusals.
 */
export function prepareCourtDribble(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBallSport.IDribble>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const params: IAutoMovieMotionHumanBallSport.IDribble = context.params;
  if (context.carrier?.support !== undefined)
    return refuseHumanMotion({
      kind: "base",
      axis: "over",
      value: context.carrier.name,
      reason: "the ball bounces on the ground, and the carrier stands on a prop",
      fix: "dribble standing or over a walk or run on the ground",
    }, context.entry.time);
  if (context.carrier === undefined) {
    const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
    if (!standing.success) return standing;
  }
  const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
    prop: params.ball,
    side: AutoMovieMotionHumanDominance.hand(context, params.hand),
    axis: "ball",
  });
  if (!held.success) return held;
  const hand: AutoMovieHumanSide = held.value;
  const holding: readonly AutoMovieHumanSide[] = AutoMovieMotionHumanEntry.holding(
    context,
    params.ball,
  );
  if (holding.length !== 1)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "hand",
      value: holding,
      reason: "a dribble pushes the ball from one hand, and both hands hold it",
      fix: "enter with the ball in the dribbling hand alone",
    }, context.entry.time);
  const count: number = Math.round(params.count);
  if (!(count >= 1))
    return createHumanRangeRefusal("count", params.count, {
      kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
    }, refuseHumanMotion);
  const { period, contact, stroke }: IAutoMovieMotionHumanBallSport.IDribble = params;
  for (const [axis, value, maximum, open, unit] of [
    ["period", period, null, "minimum", "s"],
    ["contact", contact, period, "both", "s"],
    ["stroke", stroke, null, undefined, "m"],
  ] as const) {
    const range: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum, ...(open === undefined ? {} : { open }), unit,
    });
    if (!range.success) return range;
  }
  const bounce: number = period - contact;
  // The palm's place from the pelvis along the root frame: the rig origin's
  // frame, its origin moved to where the pelvis stands over it at rest.
  const place: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    context.body.rest[AutoMovieEngineBoneIndex.hips]!,
    params.palm,
  );

  // The hand gathers the ball to the palm's place over one bounce's time,
  // then pushes, lets go, and takes each rebound back as the next push.
  const pushes: readonly number[] = Array.from({ length: count }, (_, i) => i + 1);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult(
    context,
    {
      phases: [
        { name: "gather", length: bounce, fixed: true, event: false },
        ...pushes.flatMap((i: number) => [
          { name: `push${i}`, length: contact, fixed: true },
          { name: `release${i}`, length: bounce, fixed: true },
        ]),
        { name: "held", length: contact, fixed: true },
      ],
    },
  );
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const palm = (lowered: number): IAutoMovieMotionHumanEffectorGoal => ({
    effector: { type: "hand", side: hand, surface: "palm" },
    target: {
      type: "offset",
      of: { type: "root" },
      transform: {
        position: { ...place, y: place.y - lowered },
        rotation: DOWN,
      },
    },
    align: "frame",
    track: "live",
  });
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, {
    phases,
  });
  const under: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [
    base,
  ]);
  const plannedArm: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(under, {
    phases,
    side: hand,
    stages: [
      ...pushes.flatMap((i: number): IAutoMovieMotionHumanReach.IStage<string>[] => [
        { type: "goal", goal: palm(0), start: `push${i}` },
        { type: "goal", goal: palm(stroke), start: `release${i}` },
      ]),
      { type: "goal", goal: palm(0), start: "held" },
    ],
    shape: "flat",
    recourse: [],
  });
  const admittedArm: IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> = plannedArm.success
    ? { ...plannedArm, value: joinHumanParts([...plannedArm.value.base, plannedArm.value.part]) }
    : plannedArm;
  let arm: IAutoMovieMotionHumanAuthoring.IPartOutcome = admittedArm;
  const launches: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = [];
  if (admittedArm.success) {
    const value: IAutoMovieMotionHumanPreparedPart = admittedArm.value;
    const acted: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(under, [value]);
    for (const i of pushes) {
      const launch: ReturnType<typeof AutoMovieMotionHumanCustody.prepareLaunch> = AutoMovieMotionHumanCustody.prepareLaunch(acted, {
        phases,
        prop: params.ball,
        sides: [hand],
        ...(i === 1 ? {} : { start: `push${i}` }),
        time: `release${i}`,
        aim: { type: "rebound", time: i === count ? "held" : `push${i + 1}` },
      });
      launches.push(launch);
      if (!launch.success) {
        // The aggregate drops the requested clock on failure. Keep the cues
        // before the refused push attached to its already admitted arm.
        const refusedAt: number = phases.time(`push${i}`);
        arm = { ...admittedArm, value: {
          ...value,
          events: [...value.events, ...phases.events().filter(
            (event: IAutoMovieMotionEvent): boolean => event.time < refusedAt,
          )],
        } };
        break;
      }
    }
  }
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [arm, ...launches],
    decisive: "release1",
    family: "dribble",
    interrupts: DRIBBLE_INTERRUPTS,
    ...(context.carrier === undefined ? {} : { overlay: true }),
  });
  return clock.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
