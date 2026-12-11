import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** The interrupt that keeps the settled travel pose when standing follows. */
export const TRAVEL_STAND_AT_END: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [{ target: "stand", window: { start: 1, end: 1 }, blend: 0 }],
  });
