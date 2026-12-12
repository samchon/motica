import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** The trail foot must land before either standing or walking can take over. */
export const STEP_OVER_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      { target: "stand", window: { start: "trailContact", end: 1 } },
      {
        target: "walk",
        window: { start: "trailContact", end: 1 },
        blend: "deliberate",
      },
    ],
  });
