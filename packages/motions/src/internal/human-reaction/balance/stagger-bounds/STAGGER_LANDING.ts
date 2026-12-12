import type { IAutoMovieMotionHumanTimingSavedExplicitSeconds } from "@automovie/interface";

import { STAGGER_REACTION } from "./STAGGER_REACTION";
import { STAGGER_STEP_TIME } from "./STAGGER_STEP_TIME";
import { STAGGER_TRANSFER } from "./STAGGER_TRANSFER";

/**
 * A forward recovery step's landing after the push, the time a capture step
 * takes to bear (`perturb` reads it as the step's time): the reaction, the
 * weight shift and the forward swing at the threshold of balance recovery
 * (`REACTION`, `TRANSFER`, `STEP_TIME.forward`), 458 ms.
 */
export const STAGGER_LANDING: IAutoMovieMotionHumanTimingSavedExplicitSeconds = {
  seconds:
    STAGGER_REACTION.seconds +
    STAGGER_TRANSFER.seconds +
    STAGGER_STEP_TIME.forward,
  source:
    "Cyr, Moglo and Smeesters 2005, ISB XXth Congress 401; Telonio, Cyr, Moglo and Smeesters 2005, ISB XXth Congress 430",
};
