import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Allow standing and walking once the placing hand opens. */
export const PUT_DOWN_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: { start: "release", end: 1 },
        blend: "deliberate",
      },
      {
        target: "walk",
        window: { start: "release", end: 1 },
        blend: "deliberate",
      },
    ],
  });
