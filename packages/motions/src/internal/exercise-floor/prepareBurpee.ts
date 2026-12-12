import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanConditioning,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanFoot,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { SIDES } from "../reference-frames/SIDES";
import { standingExerciseFeet } from "../workout-planning/standing-exercise/standingExerciseFeet";
import { standingWorkoutUpright } from "../workout-planning/standing-workout/standingWorkoutUpright";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";

/** Transfer from feet to palms and toes, bear the chest, then tuck and jump. */
export function prepareBurpee(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanConditioning.IBurpee>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!standing.success) return standing;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  for (const side of SIDES) {
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "palms" });
    if (!free.success) return free;
  }
  const { count, timing, palms, toes, floor, footLift, crouch, plank, bottom }: typeof context.params = context.params;
  const cycles: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", count, {
    kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
  });
  if (!cycles.success) return cycles;
  const reps: number[] = Array.from({ length: cycles.value }, (_: unknown, index: number): number => index + 1);
  for (const [name, seconds] of Object.entries(timing)) {
    const span: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("timing." + name, seconds, {
      kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
    });
    if (!span.success) return span;
  }
  const level: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("footLift", footLift, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m",
  });
  if (!level.success) return level;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult<string>(context, {
    phases: reps.flatMap((n: number): IAutoMovieMotionHumanPhases.IPhase[] => [
      { name: `lower${n}`, length: timing.enter, fixed: true },
      { name: `palms${n}`, length: timing.stretch, fixed: true },
      { name: `plank${n}`, length: timing.lower, fixed: true },
      { name: `chest${n}`, length: timing.hold, fixed: true },
      { name: `press${n}`, length: timing.press, fixed: true },
      { name: `pressed${n}`, length: timing.tuck, fixed: true },
      { name: `tucked${n}`, length: timing.drive, fixed: true },
      { name: `takeoff${n}`, length: timing.fly, fixed: true },
      { name: `landed${n}`, length: timing.absorb, fixed: true },
      { name: `absorbed${n}`, length: timing.return, fixed: true },
    ]),
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const home: IAutoMovieMotionHumanExerciseKey.IKey = standingWorkoutUpright(context.entry.posture.joints);
  const shape = (pose: IAutoMovieMotionHumanLieDown.IPose): IAutoMovieMotionHumanExerciseKey.IKey =>
    ({ ...pose, yaw: 0, lift: 0 });
  const down: IAutoMovieMotionHumanExerciseKey.IKey = shape(crouch);
  const long: IAutoMovieMotionHumanExerciseKey.IKey = shape(plank);
  const chest: IAutoMovieMotionHumanExerciseKey.IKey = shape(bottom);
  const rise: IAutoMovieMotionHumanExerciseKey.IKey = standingWorkoutUpright({
    ...home.joints,
    leftUpperArm: [180, 0, 0], rightUpperArm: [180, 0, 0],
    leftLowerArm: [0, 0, 0], rightLowerArm: [0, 0, 0],
  });
  const contacts: IAutoMovieMotionHumanBase.ISupportContact<string>[] = SIDES.flatMap(
    (side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.ISupportContact<string>[] => [
      ...standingExerciseFeet(context, side, reps.flatMap((n: number): IAutoMovieMotionHumanFoot.IPatternWindow<string>[] => [
        { leave: `palms${n}`, time: `tucked${n}` },
        { leave: `takeoff${n}`, time: `landed${n}` },
      ]), "ball").map((contact: IAutoMovieMotionHumanBase.ISupportContact<string>): IAutoMovieMotionHumanBase.ISupportContact<string> => ({ ...contact, lift: footLift })),
      ...reps.flatMap((n: number): IAutoMovieMotionHumanBase.ISupportContact<string>[] => [
        { effector: { type: "hand", side, surface: "palm" }, target: palms[side], start: `palms${n}`, end: `tucked${n}` },
        { effector: { type: "foot", side, point: "toe" }, target: toes[side], start: `plank${n}`, end: `pressed${n}`, lift: footLift },
      ]),
    ],
  );
  contacts.push(...reps.map((n: number): IAutoMovieMotionHumanBase.ISupportContact<string> => ({
    effector: { type: "region", region: "sternum" },
    target: floor,
    start: `chest${n}`, end: `press${n}`,
  })));
  return withContactWarnings(prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases, contacts, ends: "standing", balance: "free",
      keys: reps.flatMap((n: number): IAutoMovieMotionHumanBase.ISupportKey<string>[] => [
        { time: `palms${n}`, posture: down },
        { time: `plank${n}`, posture: long },
        { time: `chest${n}`, posture: chest },
        { time: `press${n}`, posture: chest },
        { time: `pressed${n}`, posture: long },
        { time: `tucked${n}`, posture: down },
        { time: `takeoff${n}`, posture: rise },
        { time: `landed${n}`, posture: home },
        { time: `absorbed${n}`, posture: down },
        { time: n === count ? "end" : `lower${n + 1}`, posture: home },
      ]),
      flights: reps.map((n: number): IAutoMovieMotionHumanBase.ISupportFlight<string> => ({ start: `takeoff${n}`, end: `landed${n}` })),
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
      decisive: `landed${count}`,
    }),
  ), clock);
}
