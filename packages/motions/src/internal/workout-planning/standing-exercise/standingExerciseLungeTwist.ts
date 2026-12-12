import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanFoot,
} from "@automovie/interface";

import { exerciseKeyMirror } from "../../exercise-keys/exerciseKeyMirror";
import { standingWorkoutArms } from "../standing-workout/standingWorkoutArms";
import type { IStandingExerciseRow } from "./IStandingExerciseRow";
import type { IStandingExerciseStride } from "./IStandingExerciseStride";
import { standingExerciseFeet } from "./standingExerciseFeet";
import { standingExerciseLungeSteps } from "./standingExerciseLungeSteps";
import { standingExerciseStride } from "./standingExerciseStride";
import { standingExerciseStrideContact } from "./standingExerciseStrideContact";

/**
 * The lunge with a twist's repetition: a forward lunge (`standingExerciseLunge`)
 * whose trunk turns toward the lead leg as the hips come down, the lumbar
 * spine 30 degrees and the thoracic 25 with both arms reaching ahead at
 * shoulder height, and turns back as they rise. The lead alternates, the
 * first on `side`; on its entry place each foot bears on its toes
 * (`standingExerciseToes`), since each one trails in turn (provisional; the
 * angles are the historical workout table's lunge-twist key).
 *
 * @param context The standing entry and the lunge.
 * @param tempo The spans.
 * @param top Seconds paused on top.
 * @returns The row.
 */
export function standingExerciseLungeTwist(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  tempo: IAutoMovieMotionHumanExercise.ITempo,
  top: number,
): IStandingExerciseRow {
  const first: AutoMovieHumanSide = context.params.side ?? "right";
  const other: AutoMovieHumanSide = first === "right" ? "left" : "right";
  const count: number = context.params.count ?? 3;
  const stride: IStandingExerciseStride = standingExerciseStride(context, first);
  // A turn toward the left is a positive twist.
  const toward: number = first === "left" ? 1 : -1;
  // The repetitions a foot leads: the first side on odd ones.
  function leads(side: AutoMovieHumanSide): number[] {
    return Array.from({ length: count }, (_, i: number) => i + 1).filter(
      (n: number): boolean => (n % 2 === 1) === (side === first),
    );
  }
  return {
    steps: standingExerciseLungeSteps(tempo, top, stride, {
      ...stride.bottom,
      joints: {
        ...stride.bottom.joints,
        ...standingWorkoutArms([80, 0, 0], 10),
        spine: [0, 0, 30 * toward],
        chest: [0, 0, 25 * toward],
      },
    }),
    alternate: exerciseKeyMirror,
    contacts: [first, other].flatMap(
      (side: AutoMovieHumanSide): IAutoMovieMotionHumanBase.ISupportContact<string>[] => {
        const led: IStandingExerciseStride =
          side === first ? stride : standingExerciseStride(context, side);
        return [
          ...standingExerciseFeet(
            context,
            side,
            leads(side).map((n: number): IAutoMovieMotionHumanFoot.IPatternWindow<string> => ({
              leave: `eccentricStart${n}`,
              time: `top${n}`,
            })),
            "toe",
          ),
          ...leads(side).map(
            (n: number): IAutoMovieMotionHumanBase.ISupportContact<string> =>
              standingExerciseStrideContact(led, `plant${n}`, `recover${n}`),
          ),
        ];
      },
    ),
    balance: "free",
  };
}
