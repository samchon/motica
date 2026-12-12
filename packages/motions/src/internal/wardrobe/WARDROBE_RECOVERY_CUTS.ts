import type {
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Let a cut enter once the handling motion has recovered. */
export const WARDROBE_RECOVERY_CUTS: IAutoMovieMotionHumanPrepared["interrupts"] =
  defineHumanCuts({
    rows: [{ target: "any", window: "fromRelax" }],
  });
