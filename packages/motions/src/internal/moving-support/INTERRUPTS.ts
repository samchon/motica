import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Continue the same support at the authored endpoint. */
export const INTERRUPTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      {
        target: "rideMovingSupport",
        window: { start: "rideEnd", end: 1 },
        keep: ["stanceFoot"],
      },
    ],
  });
