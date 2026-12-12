import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanSupport,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTerrain } from "../../terrain/AutoMovieMotionHumanTerrain";
import { GET_UP_POSES } from "../floor-support/recovery/GET_UP_POSES";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Plan a set of step-ups onto the action's raised surface, one foot moved
 * per stance over the support planner (`AutoMovieMotionHumanTerrain.support`):
 * the `side` foot steps onto the surface (`stepOn<n>`), the body rises over it
 * as the other foot steps up beside it (`top<n>`), the other foot steps back
 * down to the floor (`stepOff<n>`), and the lead foot follows it
 * (`down<n>`). Each foot set on the surface lies half a forearm and hand
 * in from its near edge, so the heel bears on it too. The two moves up share
 * the tempo's concentric seconds and the two moves down its eccentric
 * seconds (provisional; ACSM's Guidelines, 11th ed.). Each move is one
 * moving phase of the performer's clock, which the manner varies as it
 * varies every other exercise's spans.
 *
 * @param context The standing entry, already admitted standing on planted
 *   feet, and the set.
 * @param count Whole repetitions.
 * @param tempo The spans.
 * @returns The prepared set or `parameter` findings on a missing `on`, or a
 *   tempo with a pause at the bottom or a move of no seconds; and the support
 *   planner's refusals.
 */
export function prepareStepUp(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  count: number,
  tempo: IAutoMovieMotionHumanExercise.ITempo,
): ReturnType<typeof AutoMovieMotionHumanTerrain.support> {
  const { on, side, balance, manner } = context.params;
  if (on === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "on",
      value: null,
      reason: "a step-up steps onto a raised surface",
      fix: "name the surface the set steps onto, such as a box's top",
    });
  const pause: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("tempo.bottomPauseDuration", tempo.bottomPauseDuration, {
    kind: "range", minimum: 0, maximum: 0, unit: "s",
  });
  if (!pause.success) return pause;
  const rising: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("tempo.concentricDuration", tempo.concentricDuration, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!rising.success) return rising;
  const lowering: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("tempo.eccentricDuration", tempo.eccentricDuration, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!lowering.success) return lowering;
  const up: number = rising.value / 2;
  const down: number = lowering.value / 2;
  const lead: Part = `${side ?? "right"}Foot`;
  const trail: Part = lead === "rightFoot" ? "leftFoot" : "rightFoot";
  const climb: IAutoMovieMotionHumanLieDown.IPose = climbing(side ?? "right");
  const moves: Omit<IAutoMovieMotionHumanSupport.IStance, "duration">[] = Array.from(
    { length: count },
    (_, i: number): Omit<IAutoMovieMotionHumanSupport.IStance, "duration">[] => {
      const n: number = i + 1;
      return [
        { contacts: [onto(lead), bear(trail)], prefer: climb, event: `stepOn${n}` },
        { contacts: [bear(lead), onto(trail)], prefer: GET_UP_POSES.stood, event: `top${n}` },
        { contacts: [bear(lead), bear(trail, true)], prefer: climb, event: `stepOff${n}` },
        { contacts: [bear(lead, true), bear(trail)], prefer: GET_UP_POSES.stood, event: `down${n}` },
      ];
    },
  ).flat();
  // The performer's clock times each move, the manner varying it.
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult<string>(context, {
    phases: moves.map(
      (_, i: number): IAutoMovieMotionHumanPhases.IPhase<string> => ({
        name: `move${i}`,
        length: i % 4 < 2 ? up : down,
      }),
    ),
    ...(manner === undefined ? {} : { manner }),
  });
  if (!timing.success) return timing;
  const clock: IAutoMovieMotionHumanPhases<string> = timing.value;
  const stances: IAutoMovieMotionHumanSupport.IStance[] = moves.map(
    (move: Omit<IAutoMovieMotionHumanSupport.IStance, "duration">, i: number): IAutoMovieMotionHumanSupport.IStance => ({
      ...move,
      duration: AutoMovieMotionHumanPhases.span(
        clock,
        `move${i}`,
        i + 1 < moves.length ? `move${i + 1}` : "end",
      ),
    }),
  );
  const placed: ReturnType<typeof AutoMovieMotionHumanTerrain.support> = AutoMovieMotionHumanTerrain.support({
    ...context,
    params: { stances, on, ...(balance === undefined ? {} : { balance }) },
  });
  return timing.warnings === undefined ? placed : { ...placed, warnings: [...timing.warnings, ...(placed.warnings ?? [])] };
}

type Part = IAutoMovieMotionHumanSupport.Part;

/**
 * How far in from the surface's near edge a foot set on it lies, a share of
 * the forearm and hand's length: about a foot's heel-to-ball length, so the
 * whole sole bears (provisional).
 */
const INSET: number = 0.5;

/** A foot bearing where it bore, or set down anew on the floor. */
function bear(part: Part, step?: boolean): IAutoMovieMotionHumanSupport.IContact {
  return step === true ? { part, kind: "bear", step: true } : { part, kind: "bear" };
}

/** A foot set down anew on the raised surface ahead. */
function onto(part: Part): IAutoMovieMotionHumanSupport.IContact {
  return { part, kind: "bear", target: "on", step: true, inset: INSET };
}

/**
 * The stance a step-up passes on one foot raised: the lead thigh lifted 60
 * degrees over a knee bent 80, the trunk pitched 10 degrees over it
 * (provisional; the planner lays the foot on the surface nearest it).
 *
 * @param side The lead side.
 * @returns The preferred posture.
 */
function climbing(side: AutoMovieHumanSide): IAutoMovieMotionHumanLieDown.IPose {
  return {
    pitch: 10,
    roll: 0,
    joints: {
      [`${side}UpperLeg`]: [60, 0, 0],
      [`${side}LowerLeg`]: [80, 0, 0],
    },
  };
}
