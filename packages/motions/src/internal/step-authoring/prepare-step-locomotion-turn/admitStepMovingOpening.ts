import type { IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { fail as prepareStepLocomotionTurnFail } from "./fail";

/** Place a continuing gait at the cut itself, with no hold in front of it. */
export function admitStepMovingOpening(
  context: Pick<IAutoMovieMotionHumanActionContext, "offset" | "subject">,
  opening: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  return opening === 0
    ? { success: true, value: undefined }
    : prepareStepLocomotionTurnFail(context, "start", opening, "a moving gait cannot wait at its displayed cut pose");
}
