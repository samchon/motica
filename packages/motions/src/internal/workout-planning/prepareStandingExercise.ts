import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { IStandingExerciseRow } from "./standing-exercise/IStandingExerciseRow";
import type { IStandingExerciseTempo } from "./standing-exercise/IStandingExerciseTempo";
import { STANDING_EXERCISE_TEMPI } from "./standing-exercise/STANDING_EXERCISE_TEMPI";
import { standingExerciseButtKicks } from "./standing-exercise/standingExerciseButtKicks";
import { standingExerciseHighKnees } from "./standing-exercise/standingExerciseHighKnees";
import { standingExerciseJumpingJack } from "./standing-exercise/standingExerciseJumpingJack";
import { standingExerciseLunge } from "./standing-exercise/standingExerciseLunge";
import { standingExerciseLungeTwist } from "./standing-exercise/standingExerciseLungeTwist";
import { standingExerciseSplitSquat } from "./standing-exercise/standingExerciseSplitSquat";
import { standingExerciseSquat } from "./standing-exercise/standingExerciseSquat";
import { prepareStepUp } from "./prepareStepUp";
import { STANDING_WORKOUT_CUTS } from "./standing-workout/STANDING_WORKOUT_CUTS";
import { varyStandingWorkoutSteps } from "./standing-workout/varyStandingWorkoutSteps";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";

/**
 * Plan a standing bodyweight exercise counted in repetitions
 * (`IAutoMovieMotionHumanExercise`).
 *
 * Each kind is a row of keyed postures and foot supports on the one support
 * fit (`AutoMovieMotionHumanBase.support`), repeated by
 * `AutoMovieMotionHumanPhases.repeat`: the squat over both planted feet, the
 * lunge stepping its lead foot out and back over the trailing foot's ball,
 * the lunge twist alternating its lead and turning the trunk over it, the
 * split squat stepping into its stance once and out after the last
 * repetition, high knees and butt kicks raising alternate legs over the
 * standing foot, and the jumping jack bouncing on the balls of the feet
 * between its flights apart and together. The
 * step-up instead moves one foot per stance onto and off its surface over
 * the support planner (`prepareStepUp`). Each moving span is its own
 * trial of the performer's timing, a novice's less regular than an elite's.
 *
 * @param context The standing entry and the exercise.
 * @returns The repetitions, or a finding about entry, tempo, support or a timed pose.
 */
export function prepareStandingExercise(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const standing: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!standing.success) return standing;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const { params }: typeof context = context;
  const repetitions: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("count", params.count ?? 3, {
    kind: "range", minimum: 1, maximum: Number.MAX_SAFE_INTEGER, whole: true, unit: "",
  });
  if (!repetitions.success) return repetitions;
  const count: number = repetitions.value;
  const pace: IStandingExerciseTempo = STANDING_EXERCISE_TEMPI[params.kind];
  const tempo: IAutoMovieMotionHumanExercise.ITempo = params.tempo ?? pace.tempo;
  for (const [axis, value] of Object.entries(tempo)) {
    const span: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(`tempo.${axis}`, value, {
      kind: "range", minimum: 0, maximum: null, unit: "s",
      ...(params.kind === "jumpingJack" ? { open: "minimum" as const } : {}),
    });
    if (!span.success) return span;
  }
  if (params.kind === "stepUp") return prepareStepUp(context, count, tempo);
  if (params.on !== undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "on",
      value: params.on,
      reason: `a ${params.kind} stands on the floor alone`,
      fix: "omit on, or choose the stepUp kind",
    });
  const counted: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams> =
    { ...context, params: { ...params, count } };
  const row: IStandingExerciseRow = ROWS[params.kind](counted, tempo, pace.top);
  const repeated: ReturnType<typeof AutoMovieMotionHumanPhases.repeat<IStandingExerciseRow.Key>> =
    AutoMovieMotionHumanPhases.repeat<IStandingExerciseRow.Key>(context, {
      enter: { name: "enter", length: row.enter?.seconds ?? 0 },
      ...(row.enter === undefined ? {} : { first: row.enter.key }),
      count,
      steps: varyStandingWorkoutSteps(params.kind, row.steps),
      ...releasePhases(row.release),
      ...(params.manner === undefined ? {} : { manner: params.manner }),
    });
  if (!repeated.success) return repeated;
  const { phases, keys }: IAutoMovieMotionHumanPhases.IRepeated<IStandingExerciseRow.Key> = repeated.value;
  const alternate: IStandingExerciseRow["alternate"] = row.alternate;
  // The cues of the even repetitions, where an alternating row mirrors.
  const even: ReadonlySet<string> = new Set(
    Array.from({ length: Math.floor(count / 2) }, (_: unknown, i: number): number => 2 * (i + 1))
      .flatMap((n: number): string[] =>
        row.steps.flatMap(({ leave, arrive }: IStandingExerciseRow.Step): string[] => [`${leave}${n}`, `${arrive}${n}`]),
      ),
  );
  // The body moves through a take-off and a landing, and stops at every
  // other key.
  const moving: ReadonlySet<string> = new Set(
    (row.flights ?? []).flatMap(
      ({ start, end }: IAutoMovieMotionHumanBase.ISupportFlight<string>): string[] => [start, end],
    ),
  );
  const postures: IAutoMovieMotionHumanBase.ISupportKey<string>[] = [];
  for (const { time, value } of keys) {
    let posture: IAutoMovieMotionHumanExerciseKey.IKey;
    if (typeof value === "function") {
      const timed: ReturnType<typeof value> = value(phases, time);
      if (!timed.success) return withContactWarnings(timed, repeated);
      posture = timed.value;
    } else posture = alternate !== undefined && even.has(time) ? alternate(value) : value;
    postures.push({ time, posture, stop: !moving.has(time) });
  }
  return withContactWarnings(prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases,
      // A foot that leaves its place as the act opens, or regains it as the
      // next repetition leaves, bears there for no time.
      contacts: row.contacts.filter(
        ({ start = "start", end = "end" }: IAutoMovieMotionHumanBase.ISupportContact<string>): boolean =>
          phases.time(end) > phases.time(start),
      ),
      keys: postures,
      ...(row.flights === undefined ? {} : { flights: row.flights }),
      balance: row.balance,
      ends: "standing",
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      family: "exercise",
      parts: [],
      interrupts: {
        ...STANDING_WORKOUT_CUTS,
        exercise: STANDING_WORKOUT_CUTS.stand!,
      },
    }),
  ), repeated);
}

/**
 * The repeated clock's close for a row's release: a step back that lands in
 * its key at `relax` and a still settle after it, so the returning foot
 * bears; a still settle on the planted feet before `relax`; or nothing.
 */
function releasePhases(
  release: IStandingExerciseRow["release"],
): Pick<
  IAutoMovieMotionHumanPhases.IRepeatedSpec<IAutoMovieMotionHumanExerciseKey.IKey>,
  "release" | "end" | "last"
> {
  if (release === undefined) return { end: "relax" };
  if (release.type === "settle")
    return {
      release: { name: "settle", length: release.seconds, still: true },
      end: "relax",
    };
  return {
    release: { name: "release", length: release.seconds },
    end: { name: "relax", length: release.settle, still: true },
    last: release.key,
  };
}

/** Each kind's row. */
const ROWS: Readonly<
  Record<
    Exclude<IAutoMovieMotionHumanExercise.Kind, "stepUp">,
    (
      context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
      tempo: IAutoMovieMotionHumanExercise.ITempo,
      top: number,
    ) => IStandingExerciseRow
  >
> = {
  squat: standingExerciseSquat,
  lunge: standingExerciseLunge,
  splitSquat: standingExerciseSplitSquat,
  lungeTwist: standingExerciseLungeTwist,
  highKnees: standingExerciseHighKnees,
  buttKicks: standingExerciseButtKicks,
  jumpingJack: standingExerciseJumpingJack,
};
