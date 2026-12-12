import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/**
 * Cancel table of every hand-over outcome: once the offer's hold ends, the
 * hand is free in a transfer and carries the kept prop otherwise. `offerEnd`
 * is published by every outcome, while `release` is published by a transfer
 * alone.
 */
export const HANDOVER_INTERRUPTS: IAutoMovieMotionHumanActionLaw["interrupts"] =
  defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: { start: "offerEnd", end: 1 },
        blend: "deliberate",
      },
      {
        target: "walk",
        window: { start: "offerEnd", end: 1 },
        blend: "deliberate",
      },
    ],
  });
