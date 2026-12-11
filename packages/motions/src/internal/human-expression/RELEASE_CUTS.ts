import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

export const RELEASE_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      { target: "any", window: { start: "release", end: 1 }, blend: "smooth" },
    ],
  });
