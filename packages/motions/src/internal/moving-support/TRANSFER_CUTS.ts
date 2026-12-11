import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

export const TRANSFER_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      {
        target: "rideMovingSupport",
        window: { start: "boarded", end: 1 },
        keep: ["stanceFoot"],
      },
    ],
  });
