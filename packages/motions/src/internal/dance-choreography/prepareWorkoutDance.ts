import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanWorkout } from "../../exercise/AutoMovieMotionHumanWorkout";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { readMotionManner } from "../phase-clock/readMotionManner";
import { locatePhaseFailure } from "../phase-clock/locatePhaseFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { HUMAN_WORKOUT_RELAX_CUT as RELAX_CUT } from "../workout-planning/HUMAN_WORKOUT_RELAX_CUT";
import { WORKOUT_DANCE } from "./WORKOUT_DANCE";
import { WORKOUT_DANCE_STEP } from "./WORKOUT_DANCE_STEP";
import { WORKOUT_DANCE_SWING_SHARE } from "./WORKOUT_DANCE_SWING_SHARE";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/** The beat-locked figures: the stepping ones and the planted ones. */
type Figure =
  | AutoMovieMotionHumanWorkout.IDanceSteps
  | AutoMovieMotionHumanWorkout.IDancePlanted;

/** Prepare the beat clock and the feet's and hips' figure for a standing dance. */
export function prepareWorkoutDance(
  context: IAutoMovieMotionHumanActionContext<Figure>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const params: Figure = context.params;
  const { bpm = 120, count = 8, lock }: Figure = params;
  // The figure starts on the named foot, else the dancer's dominant foot.
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.foot(
    context,
    params.side,
  );
  const clock = AutoMovieMotionHumanPhases.beatSequence(context, {
      ...(lock === undefined
        ? {}
        : {
            source: {
              type: "cues",
              entity: lock.of,
              mode: lock.mode ?? "regularized",
              ...(lock.event === undefined ? {} : { event: lock.event }),
            },
          }),
      bpm,
      count,
      lead: WORKOUT_DANCE_SWING_SHARE,
      finish: "relax",
    });
  if (clock.value === null) return noHumanMotionValue(clock);
  const { phases, windows }: IAutoMovieMotionHumanPhases.IBeatSequence = clock.value;
  // The figure's feet over the whole act.
  function base(
    feet: Pick<IAutoMovieMotionHumanBase.IFootwork<string>, "steps" | "sink" | "weight">,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
    const feetPlaced = AutoMovieMotionHumanBase.footwork(context, {
      phases,
      start: "start",
      end: "end",
      ...feet,
    });
    const action: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(context, phases, feetPlaced, (base) => AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: clock.success ? phases : { ...phases, events: () => [] },
      base,
      family: "dance",
      parts: [],
      interrupts: { dance: RELAX_CUT, stand: RELAX_CUT, walk: RELAX_CUT },
      ...(clock.success ? { decisive: "beat1" } : {}),
    }));
    const warnings = [...(clock.warnings ?? []), ...(action.warnings ?? [])];
    if (!clock.success) return {
      ...clock, value: action.value, warnings,
      errors: [...clock.errors, ...(action.success ? [] : action.errors)],
    };
    return warnings.length === 0 ? action : { ...action, warnings };
  }
  // The planted figures move the hips alone, by the authored excursion.
  function planted(
    figure: AutoMovieMotionHumanWorkout.IDancePlanted,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
    const excursion: number = figure.excursion;
    // An absent or non-finite excursion refuses with a nonpositive one.
    if (!(excursion > 0) || !Number.isFinite(excursion))
      return refuseHumanMotion({
        kind: "parameter",
        axis: "excursion",
        value: excursion,
        feasible: { kind: "range", minimum: 0, maximum: null, unit: "m" },
        reason: `a ${figure.kind} moves the hips by a positive distance on each beat`,
        fix: "give the metres the hips travel on each beat",
      }, context.offset);
    if (figure.kind === "bounce")
      return base({
        steps: [],
        sink: [
          ...windows.flatMap(
            ({ leave, time }): IAutoMovieMotionHumanBase.ISink<string>[] => [
              { time: leave, depth: 0 },
              { time, depth: excursion },
            ],
          ),
          { time: "end", depth: 0 },
        ],
      });
    // The sway carries the hips over alternate feet, at each side on a beat
    // and first toward `side`, as a share of the way from the feet's centre
    // to the ankle the excursion reaches, and centres them again at the end.
    const { left, right } = context.entry.feet;
    const reach: number =
      Math.hypot(right.ankle.x - left.ankle.x, right.ankle.z - left.ankle.z) / 2;
    if (excursion > reach)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "excursion",
        value: excursion,
        feasible: { kind: "range", minimum: 0, maximum: reach, unit: "m" },
        reason: "a sway carries the hips no further than over one ankle, half the stance's width",
        fix: `give at most ${reach.toFixed(3)} m, or stand with the feet wider`,
      }, context.offset);
    const other: AutoMovieHumanSide = side === "left" ? "right" : "left";
    return base({
      steps: [],
      weight: [
        ...windows.map(
          ({ time }, index: number): IAutoMovieMotionHumanBase.IWeight<string> => ({
            time,
            side: index % 2 === 0 ? side : other,
            share: excursion / reach,
          }),
        ),
        { time: "end", side, share: 0 },
      ],
    });
  }
  // A switch narrows each figure by all of its kinds at once.
  switch (params.kind) {
    case "stepTouch":
    case "boxStep": {
      const manner: ReturnType<typeof readMotionManner> = readMotionManner(context, params.manner);
      if (!manner.success) {
        const failure: ReturnType<typeof locatePhaseFailure> = locatePhaseFailure(context, manner);
        return withContactWarnings(clock.success ? failure : {
          ...failure, errors: [...clock.errors, ...failure.errors],
        }, clock);
      }
      // The stepping figures walk a floor pattern.
      return withContactWarnings(base(
        AutoMovieMotionHumanFoot.pattern(context, {
          lead: side,
          // Forward offsets in figure steps, converted to the pattern's
          // shoulder widths.
          pattern: forwardInSteps(context, WORKOUT_DANCE[params.kind]),
          windows,
          // The beat fixes the timing; the manner's extent lifts the swing.
          clearance: 0.04 * manner.value.extent,
        }),
      ), manner);
    }
    case "bounce":
    case "sway":
      return planted(params);
  }
}

/** Scale a pattern's forward offsets from figure steps to shoulder widths. */
function forwardInSteps(
  context: IAutoMovieMotionHumanActionContext<Figure>,
  pattern: IAutoMovieMotionHumanFoot.IPattern<string>["pattern"],
): IAutoMovieMotionHumanFoot.IPattern<string>["pattern"] {
  const { hipHeight, shoulderHalfWidth } = context.body.measure;
  const scale: number = (WORKOUT_DANCE_STEP * hipHeight) / (2 * shoulderHalfWidth);
  const [first, ...rest] = pattern.map(
    ([lead, lateral, forward]: IAutoMovieMotionHumanFoot.IPatternStep): IAutoMovieMotionHumanFoot.IPatternStep =>
      [lead, lateral, forward * scale],
  );
  return [first!, ...rest];
}
