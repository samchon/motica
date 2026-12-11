import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";

/**
 * Cancel table.
 */
export const interrupts: IAutoMovieMotionHumanActionLaw["interrupts"] =
  defineHumanCuts({
    rows: [
      { target: "stand", window: "fromRelax", blend: "smooth" },
      { target: "martialArt", window: "fromRelax", blend: "smooth" },
    ],
  });
