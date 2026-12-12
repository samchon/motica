import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanExercise,
} from "@automovie/interface";

import type { IStandingExerciseRow } from "./IStandingExerciseRow";
import { standingExerciseLegDrill } from "./standingExerciseLegDrill";

/**
 * High knees' repetition: one knee rises until its thigh is level ahead of
 * the hip with the ankle under the knee and the toes dropped 15 degrees, as
 * a running drill on the spot (the contract's keys).
 *
 * @param context The standing entry and the drill.
 * @param tempo The spans.
 * @param top Seconds paused on top.
 * @returns The row.
 */
export function standingExerciseHighKnees(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  tempo: IAutoMovieMotionHumanExercise.ITempo,
  top: number,
): IStandingExerciseRow {
  return standingExerciseLegDrill(context, tempo, top, [90, 90, -15]);
}
