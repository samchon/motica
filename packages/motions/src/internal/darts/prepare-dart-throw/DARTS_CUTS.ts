import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";

/** Stand can take over when the throwing arm begins recovery. */
export const DARTS_CUTS: IAutoMovieMotionHumanPrepared["interrupts"] =
  defineHumanCuts({
    rows: [{ target: "stand", window: "fromRelax", blend: "smooth" }],
  });
