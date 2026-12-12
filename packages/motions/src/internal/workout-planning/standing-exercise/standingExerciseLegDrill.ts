import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanFoot,
} from "@automovie/interface";

import { exerciseKeyMirror } from "../../exercise-keys/exerciseKeyMirror";
import { standingWorkoutArms } from "../standing-workout/standingWorkoutArms";
import { standingWorkoutUpright } from "../standing-workout/standingWorkoutUpright";
import type { IStandingExerciseRow } from "./IStandingExerciseRow";
import { standingExerciseFeet } from "./standingExerciseFeet";

/**
 * A running drill's repetition on the spot: one leg leaves the floor over the
 * eccentric span and reaches its drill's angles at `bottom`, the opposite arm
 * swung forward and the same arm back with both elbows at a right angle as
 * in running; it lowers over the concentric span to stand at `top`.
 * Repetitions alternate the leg, the first on `side`, and the fit keeps the
 * hips over the standing foot. After the last repetition the act stands one
 * more concentric span on both feet from `settle`, so the last foot bears
 * before `relax` (the arm swing is provisional).
 *
 * @param context The standing entry and the drill.
 * @param tempo The spans.
 * @param top Seconds paused on top.
 * @param leg The raised leg's hip, knee and ankle flexion in degrees.
 * @returns The row.
 */
export function standingExerciseLegDrill(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  tempo: IAutoMovieMotionHumanExercise.ITempo,
  top: number,
  leg: readonly [hip: number, knee: number, ankle: number],
): IStandingExerciseRow {
  const first: AutoMovieHumanSide = context.params.side ?? "right";
  const other: AutoMovieHumanSide = first === "right" ? "left" : "right";
  const count: number = context.params.count ?? 3;
  const raised: IAutoMovieMotionHumanExerciseKey.IKey = standingWorkoutUpright({
    [`${first}UpperLeg`]: [leg[0], 0, 0],
    [`${first}LowerLeg`]: [leg[1], 0, 0],
    [`${first}Foot`]: [leg[2], 0, 0],
    [`${other}UpperArm`]: [45, 10, 0],
    [`${other}LowerArm`]: [90, 0, 0],
    [`${first}UpperArm`]: [-30, 10, 0],
    [`${first}LowerArm`]: [90, 0, 0],
  });
  // The leg of repetition n: the first side on odd repetitions.
  function lifts(side: AutoMovieHumanSide): IAutoMovieMotionHumanFoot.IPatternWindow<string>[] {
    return Array.from({ length: count }, (_, i: number) => i + 1)
      .filter((n: number): boolean => (n % 2 === 1) === (side === first))
      .map((n: number): IAutoMovieMotionHumanFoot.IPatternWindow<string> => ({ leave: `eccentricStart${n}`, time: `top${n}` }));
  }
  return {
    steps: [
      {
        leave: "eccentricStart",
        arrive: "bottom",
        seconds: tempo.eccentricDuration,
        hold: tempo.bottomPauseDuration,
        key: raised,
      },
      {
        leave: "concentricStart",
        arrive: "top",
        seconds: tempo.concentricDuration,
        hold: top,
        key: standingWorkoutUpright(standingWorkoutArms([0, 10, 0], 60)),
      },
    ],
    alternate: exerciseKeyMirror,
    release: { type: "settle", seconds: tempo.concentricDuration },
    contacts: [
      ...standingExerciseFeet(context, first, lifts(first)),
      ...standingExerciseFeet(context, other, lifts(other)),
    ],
    balance: "static",
  };
}
