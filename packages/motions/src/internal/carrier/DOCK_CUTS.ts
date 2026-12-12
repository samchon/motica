import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Both destination plants are available to a standing continuation. */
export const DOCK_CUTS: IAutoMovieMotionHumanPrepared["interrupts"] =
  defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: { start: "trailContact", end: 1 },
        keep: ["stanceFoot"],
      },
      {
        target: "walk",
        window: { start: "trailContact", end: 1 },
        keep: ["stanceFoot"],
      },
    ],
  });
