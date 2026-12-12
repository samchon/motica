import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

export const RECOVERY_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      { target: "any", window: { start: "recover", end: 1 }, blend: "smooth" },
    ],
  });
