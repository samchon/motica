import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";

/** A catch can enter as a gesture or look ends during the approach. */
export const CATCH_ACCEPTS: IAutoMovieMotionHumanPrepared["accepts"] =
  defineHumanCuts({
    rows: [
      { target: "gesture", window: "anytime", blend: "quick" },
      { target: "look", window: "anytime", blend: "quick" },
    ],
  });
