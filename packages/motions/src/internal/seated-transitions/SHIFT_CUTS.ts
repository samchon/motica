import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Cuts out of a seat shift once reseated: a rise or another shift. */
export const SHIFT_CUTS: IAutoMovieMotionHumanPreparedCuts = defineHumanCuts(
  {
    rows: [
      { target: "rise", window: { start: "seatContact", end: 1 } },
      { target: "shift", window: { start: "seatContact", end: 1 } },
      { target: "any", window: { start: "seatContact", end: 1 } },
    ],
  },
);
