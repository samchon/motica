import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Let a new swim enter once the preceding bout reaches its relax cue. */
export const SURFACE_SWIM_CUTS: IAutoMovieMotionHumanPrepared["interrupts"] =
  defineHumanCuts({
    rows: [{ target: "swim", window: "fromRelax", blend: "smooth" }],
  });
