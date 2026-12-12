import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";

/**
 * Cancel table.
 */
export const interrupts: IAutoMovieMotionHumanActionLaw["interrupts"] =
  defineHumanCuts({
    rows: [
      { target: "stand", window: "fromRelax", blend: "smooth" },
      { target: "putDown", window: "fromRelax", blend: "smooth" },
      { target: "gesture", window: "fromRelax", blend: "smooth" },
      { target: "walk", window: "fromRelax", blend: "smooth" },
      { target: "flinch", window: "anytime", blend: "reflex" },
    ],
  });
