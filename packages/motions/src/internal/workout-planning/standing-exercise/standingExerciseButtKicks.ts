import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanExercise,
} from "@automovie/interface";

import { AutoMovieMotionHumanLimits } from "../../../authoring/AutoMovieMotionHumanLimits";
import { BUTT_KICK_KNEE } from "./BUTT_KICK_KNEE";
import type { IStandingExerciseRow } from "./IStandingExerciseRow";
import { standingExerciseLegDrill } from "./standingExerciseLegDrill";

/**
 * Butt kicks' repetition: the thigh stays near upright, 10 degrees ahead of
 * the hip, while the knee folds as a sprinter's swing leg folds it
 * (`BUTT_KICK_KNEE`), within the performer's own flexion range, and the ankle
 * points 20 degrees, so the heel swings up behind toward the buttock, as a
 * running drill on the spot (the thigh and the ankle are provisional).
 *
 * @param context The standing entry and the drill.
 * @param tempo The spans.
 * @param top Seconds paused on top.
 * @returns The row.
 */
export function standingExerciseButtKicks(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  tempo: IAutoMovieMotionHumanExercise.ITempo,
  top: number,
): IStandingExerciseRow {
  const first: "left" | "right" = context.params.side ?? "right";
  // A knee whose range is free takes the sprinter's fold whole.
  const knee: number = Math.min(
    BUTT_KICK_KNEE,
    AutoMovieMotionHumanLimits.of(context).joints[`${first}LowerLeg`]?.flexion
      .maximum ?? BUTT_KICK_KNEE,
  );
  return standingExerciseLegDrill(context, tempo, top, [10, knee, -20]);
}
