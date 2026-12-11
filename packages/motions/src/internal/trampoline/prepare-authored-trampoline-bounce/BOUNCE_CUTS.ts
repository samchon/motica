import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";

export const BOUNCE_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: "fromRelax",
        keep: ["stanceFoot"],
        blend: "smooth",
      },
      {
        target: "trampolineBounce",
        window: "fromRelax",
        keep: ["stanceFoot"],
        blend: "smooth",
      },
    ],
  });
