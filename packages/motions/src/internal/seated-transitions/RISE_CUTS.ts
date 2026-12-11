import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Cuts out of a rise once standing, keeping the stance foot planted. */
export const RISE_CUTS: IAutoMovieMotionHumanPreparedCuts = defineHumanCuts(
  {
    rows: [
      {
        target: "stand",
        window: { start: "standing", end: 1 },
        keep: ["stanceFoot"],
      },
      {
        target: "walk",
        window: { start: "standing", end: 1 },
        keep: ["stanceFoot"],
      },
    ],
  },
);
