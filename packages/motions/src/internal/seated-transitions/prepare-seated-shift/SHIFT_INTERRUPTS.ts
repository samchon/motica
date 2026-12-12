import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";

export const SHIFT_INTERRUPTS: IAutoMovieMotionHumanActionLaw["interrupts"] =
  defineHumanCuts({
    rows: [
      {
        target: "rise",
        window: { start: "seatContact", end: 1 },
        blend: "deliberate",
      },
      { target: "shift", window: { start: "seatContact", end: 1 } },
    ],
  });
