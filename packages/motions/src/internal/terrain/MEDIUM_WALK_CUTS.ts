import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Keep the final stance across a cut to the next action on foot. */
export const MEDIUM_WALK_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: ["stand", "walk", "mediumWalk"].map(
      (target) => ({
        target,
        window: { start: "arrived", end: 1 },
        keep: ["stanceFoot"],
      }) as const,
    ),
  });
