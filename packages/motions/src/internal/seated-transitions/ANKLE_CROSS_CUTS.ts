import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Cuts out of an ankle cross once the foot is down: a rise or another cross. */
export const ANKLE_CROSS_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      { target: "rise", window: { start: "footDown", end: 1 } },
      { target: "crossAnkleOverKnee", window: { start: "footDown", end: 1 } },
    ],
  });
