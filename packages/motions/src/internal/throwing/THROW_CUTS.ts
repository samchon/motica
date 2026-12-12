import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Standing can take over the delivery once the ball leaves. */
export const THROW_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      { target: "stand", window: { start: "release", end: 1 }, blend: "smooth" },
    ],
  });
