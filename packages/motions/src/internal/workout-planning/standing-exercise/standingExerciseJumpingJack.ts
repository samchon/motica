import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieResult,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanFoot } from "../../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanLimits } from "../../../authoring/AutoMovieMotionHumanLimits";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { STANDING_WORKOUT_BOTH_FEET } from "../standing-workout/STANDING_WORKOUT_BOTH_FEET";
import { standingWorkoutArms } from "../standing-workout/standingWorkoutArms";
import { standingWorkoutUpright } from "../standing-workout/standingWorkoutUpright";
import type { IStandingExerciseRow } from "./IStandingExerciseRow";
import { standingExerciseFeet } from "./standingExerciseFeet";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The jumping jack's repetition: two flights, each landing in a bounce.
 *
 * From `eccentricStart` both feet leave the floor and the body flies to land
 * apart at `bottom`, each foot 1.5 half shoulder widths from the midline,
 * with the straight arms swept up over the head; from `concentricStart` the
 * feet jump back and land together at `top`, the arms down at the sides. The
 * eccentric and concentric seconds are the two flights, which the support fit
 * carries on gravity's arc.
 *
 * Each floor span is a bounce on the balls of the feet: the legs brake the
 * landing to rest in a dip and drive back up into the next take-off. The
 * span is shared between the sink and the push so that both reach one depth.
 * A half that turns a rate `v` to rest, or rest into `v`, at a steady force
 * over `t` seconds sinks `v t / 2`, half again the least the support's
 * monotone root curve needs to meet the flight's rate. The dip is read on the
 * timed clock, so it follows the manner and each repetition's own seconds,
 * and it takes the deeper half's depth. The knees bend into it with the thigh
 * and the shank leaning alike, so the trunk stays upright over the feet. The
 * act opens with a dip from the stand and closes by rising out of the last
 * one. The spacing is the contract's and provisional.
 *
 * @param context The standing entry and the drill.
 * @param tempo The spans.
 * @param top Seconds paused on top.
 * @returns The row.
 */
export function standingExerciseJumpingJack(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  tempo: IAutoMovieMotionHumanExercise.ITempo,
  top: number,
): IStandingExerciseRow {
  const count: number = context.params.count ?? 3;
  const out: number = tempo.eccentricDuration;
  const back: number = tempo.concentricDuration;
  // The sink after a landing and the push into the next take-off reach one
  // depth, `v t / 2` each, so they share the floor span inversely to their
  // flights' rates, which grow with the flights' seconds.
  const share = (span: number, landing: number, takeoff: number): { sink: number; push: number } => ({
    sink: (span * takeoff) / (landing + takeoff),
    push: (span * landing) / (landing + takeoff),
  });
  const apart: ReturnType<typeof share> = share(tempo.bottomPauseDuration, out, back);
  const together: ReturnType<typeof share> = share(top, back, out);
  const { shoulderHalfWidth, hipHalfWidth, thigh, shank } = context.body.measure;
  // Each foot moves out from under its hip to 1.5 half shoulder widths from
  // the midline, in the pattern's shoulder widths.
  const spacing: number = (1.5 * shoulderHalfWidth - hipHalfWidth) / (2 * shoulderHalfWidth);
  const footprints: readonly IAutoMovieMotionHumanBase.IFootfall<string>[] =
    AutoMovieMotionHumanFoot.pattern<string>(context, {
      lead: "right",
      pattern: [
        [true, -spacing, 0],
        [false, spacing, 0],
      ],
      windows: [
        { leave: "eccentricStart1", time: "bottom1" },
        { leave: "eccentricStart1", time: "bottom1" },
      ],
      clearance: 0,
    }).steps;
  const leg: number = thigh + shank;
  // The straight legs stand the root lower apart than together, by their
  // fall at the hips' spread.
  const spread: number = leg * (1 - Math.cos(OPEN * RADIAN));
  // The deepest dip the performer's knees and ankles bend to: the knee its
  // flexion, the ankle half of it.
  const joints = AutoMovieMotionHumanLimits.of(context).joints;
  const deepest: number = Math.min(
    ...STANDING_WORKOUT_BOTH_FEET.flatMap((side: AutoMovieHumanSide): number[] => [
      joints[`${side}LowerLeg`]?.flexion.maximum ?? Infinity,
      2 * (joints[`${side}Foot`]?.flexion.maximum ?? Infinity),
    ]),
  );
  const pose = (open: boolean, knee: number): IAutoMovieMotionHumanExerciseKey.IKey =>
    standingWorkoutUpright({
      ...standingWorkoutArms(open ? [0, 170, 0] : [0, 10, 0], 10),
      ...bend(open ? OPEN : 0, knee),
    });
  // The dip of a bounce on the timed clock. Each half's rate is the flight's
  // own at the floor's end, `g T / 2` plus the root's climb to the flight's
  // far end over its seconds: up from the feet apart, down from together.
  const dip = (
    open: boolean,
    phases: IAutoMovieMotionHumanPhases<string>,
    halves: readonly IBounceHalf[],
  ): IAutoMovieResult<IAutoMovieMotionHumanExerciseKey.IKey, IAutoMovieMotionError, null> => {
    const climb: number = open ? spread : -spread;
    const depth: number = Math.max(
      ...halves.map(({ flight, floor }: IBounceHalf): number => {
        const seconds: number = AutoMovieMotionHumanPhases.span(phases, flight[0], flight[1]);
        const rate: number = (AutoMovieEngineGravity.STANDARD * seconds) / 2 + climb / seconds;
        return (rate * AutoMovieMotionHumanPhases.span(phases, floor[0], floor[1])) / 2;
      }),
    );
    // Thigh and shank leaning alike by half the knee's bend lower the hips by
    // their straight height times one less the half bend's cosine.
    const knee: number = (2 * Math.acos(1 - depth / (leg * Math.cos((open ? OPEN : 0) * RADIAN)))) / RADIAN;
    if (!(knee <= deepest))
      return refuseHumanMotion({
        kind: "parameter",
        axis: "tempo",
        value: depth,
        reason: `a jumping jack's bounce sinks ${depth.toFixed(3)} m between its flights, deeper than the performer's knees and ankles bend`,
        fix: "shorten the flights or the pause apart, or perform at a quicker pace",
      });
    return { success: true, value: pose(open, knee) };
  };
  const straight = { open: pose(true, 0), closed: pose(false, 0) };
  const rep = (time: string, stem: string): number => Number(time.slice(stem.length));
  const reps: number[] = Array.from({ length: count }, (_: unknown, i: number): number => i + 1);
  return {
    // The act opens with a dip from the stand into the first take-off.
    enter: {
      seconds: together.sink,
      key: (phases: IAutoMovieMotionHumanPhases<string>, time: string): ReturnType<typeof dip> =>
        dip(false, phases, [{ flight: ["eccentricStart1", "bottom1"], floor: [time, "eccentricStart1"] }]),
    },
    steps: [
      { leave: "pushTogether", arrive: "eccentricStart", seconds: together.push, key: straight.closed },
      { leave: "flyOut", arrive: "bottom", seconds: out, key: straight.open },
      {
        leave: "sinkApart",
        arrive: "dipApart",
        seconds: apart.sink,
        key: (phases: IAutoMovieMotionHumanPhases<string>, time: string): ReturnType<typeof dip> => {
          const n: number = rep(time, "dipApart");
          return dip(true, phases, [
            { flight: [`eccentricStart${n}`, `bottom${n}`], floor: [`bottom${n}`, time] },
            { flight: [`concentricStart${n}`, `top${n}`], floor: [time, `concentricStart${n}`] },
          ]);
        },
      },
      { leave: "pushApart", arrive: "concentricStart", seconds: apart.push, key: straight.open },
      { leave: "flyIn", arrive: "top", seconds: back, key: straight.closed },
      {
        leave: "sinkTogether",
        arrive: "dipTogether",
        seconds: together.sink,
        key: (phases: IAutoMovieMotionHumanPhases<string>, time: string): ReturnType<typeof dip> => {
          const n: number = rep(time, "dipTogether");
          const halves: IBounceHalf[] = [
            { flight: [`concentricStart${n}`, `top${n}`], floor: [`top${n}`, time] },
          ];
          // The last dip drives into no take-off: the act rises out of it.
          if (n < count)
            halves.push({ flight: [`eccentricStart${n + 1}`, `bottom${n + 1}`], floor: [time, `eccentricStart${n + 1}`] });
          return dip(false, phases, halves);
        },
      },
    ],
    // The act closes by rising out of the last dip and standing a pause.
    release: { type: "step", seconds: together.push, key: straight.closed, settle: top },
    contacts: STANDING_WORKOUT_BOTH_FEET.flatMap((side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.ISupportContact<string>[] => [
      ...standingExerciseFeet(
        context,
        side,
        reps.map((n: number): IAutoMovieMotionHumanFoot.IPatternWindow<string> => ({
          leave: `eccentricStart${n}`,
          time: `top${n}`,
        })),
        "ball",
      ),
      ...reps.map(
        (n: number): IAutoMovieMotionHumanBase.ISupportContact<string> => {
          // The pattern lists the right (lead) footprint first.
          const footprint: IAutoMovieMotionHumanBase.IFootfall<string> =
            footprints[side === "right" ? 0 : 1]!;
          return {
            effector: { type: "foot", side, point: footprint.point ?? "ball" },
            target: footprint.target,
            start: `bottom${n}`,
            end: `concentricStart${n}`,
          };
        },
      ),
    ]),
    // Out from the feet together to the feet apart, then back in.
    flights: reps.flatMap((n: number): IAutoMovieMotionHumanBase.ISupportFlight<string>[] => [
      { start: `eccentricStart${n}`, end: `bottom${n}` },
      { start: `concentricStart${n}`, end: `top${n}` },
    ]),
    balance: "free",
  };
}

/** One half of a bounce: the flight it lands from or takes off into, and its floor span. */
interface IBounceHalf {
  /** The flight's take-off and landing. */
  flight: readonly [string, string];

  /** The half's start and end on the floor. */
  floor: readonly [string, string];
}

/**
 * Both legs at a hip abduction, bent at the knee with the thigh and the shank
 * leaning alike, so the hip stays over the ankle and the foot keeps its pitch.
 */
function bend(abduction: number, knee: number): IAutoMovieMotionHumanJoints.Angles {
  return {
    leftUpperLeg: [knee / 2, abduction, 0],
    rightUpperLeg: [knee / 2, abduction, 0],
    leftLowerLeg: [knee, 0, 0],
    rightLowerLeg: [knee, 0, 0],
    leftFoot: [knee / 2, 0, 0],
    rightFoot: [knee / 2, 0, 0],
  };
}

/** Each hip's abduction with the feet apart, degrees (provisional). */
const OPEN: number = 12;

/** Radians per degree. */
const RADIAN: number = Math.PI / 180;
