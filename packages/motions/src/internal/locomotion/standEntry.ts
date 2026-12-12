import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareStandKeys } from "../foot-support/prepareStandKeys";
import { STAND_SETTLE } from "./STAND_SETTLE";

/** The standing posture before the stance's settle begins. */
export function standEntry(
  context: IAutoMovieMotionHumanActionContext,
): IAutoMovieResult<IAutoMovieMotionHumanPosture, IAutoMovieMotionError, null> {
  const standing: ReturnType<typeof prepareStandKeys> =
    prepareStandKeys(context, STAND_SETTLE);
  return standing.success ? { ...standing, value: standing.value.entry() } : standing;
}
