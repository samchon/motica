import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** The historical support sequence can yield to a stand throughout the act. */
export const SUPPORT_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [{ target: "stand", window: "anytime", blend: "deliberate" }],
  });
