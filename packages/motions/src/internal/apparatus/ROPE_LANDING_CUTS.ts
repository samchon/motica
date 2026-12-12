import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** The cut from a rope landing into standing, keeping the stance foot. */
export const ROPE_LANDING_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: "fromRelax",
        keep: ["stanceFoot"],
        blend: "smooth",
      },
    ],
  });
