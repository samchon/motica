import type { IAutoMovieMotionHumanTimingSavedExplicitSeconds } from "@automovie/interface";

import { STAGGER_LANDING } from "../stagger-bounds/STAGGER_LANDING";

/**
 * A forward recovery step's landing after the push (`staggerBounds.LANDING`),
 * the step's time `perturb` reads.
 */
export const STAGGER_FIRST_LANDING: IAutoMovieMotionHumanTimingSavedExplicitSeconds =
  STAGGER_LANDING;
