import type { IAutoMovieMotionHumanActionPlan } from "@automovie/interface";

import type { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";

/** Lower tracks have to admit the sampled posture before a gesture fits its arms. */
export interface IGestureBase extends IAutoMovieMotionHumanActionPlan {
  /** Absent for a carrier or stand whose posture is already known. */
  observe?: ReturnType<typeof prepareHumanBeneathObservation>;
}
