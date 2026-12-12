import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Cuts an ankle cross accepts from a sit once seated. */
export const ANKLE_CROSS_ACCEPTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [{ target: "sit", window: { start: "seated", end: 1 } }],
  });
