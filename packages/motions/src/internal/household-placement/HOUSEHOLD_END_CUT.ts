import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Allow another act at the completed chore while keeping supports and grip. */
export const HOUSEHOLD_END_CUT: IAutoMovieMotionHumanPreparedCuts = defineHumanCuts(
  {
    rows: [
      {
        target: "any",
        window: { start: 1, end: 1 },
        keep: ["stanceFoot", "grip"],
      },
    ],
  },
);
