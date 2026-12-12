import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/**
 * Cancel table.
 */
export const HUMAN_KISS_INTERRUPTS: IAutoMovieMotionHumanActionLaw["interrupts"] =
  defineHumanCuts({
    rows: [
      { target: "stand", window: "fromRelax", blend: "smooth" },
      { target: "touch", window: "fromRelax", blend: "smooth" },
      { target: "walk", window: "fromRelax", blend: "smooth" },
      { target: "flinch", window: "anytime", blend: "reflex" },
    ],
  });
