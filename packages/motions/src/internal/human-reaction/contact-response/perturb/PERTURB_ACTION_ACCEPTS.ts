import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../../../action-cuts/defineHumanCuts";

/**
 * A reaction interrupts whatever the body was doing, at any instant, as a
 * reflex.
 */
export const PERTURB_ACTION_ACCEPTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [{ target: "any", window: "anytime", blend: "reflex" }],
  });
