import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Leaving a stopped carrier can keep the first hand's grip. */
export const retentiveCuts: IAutoMovieMotionHumanPrepared["interrupts"] =
  defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: { start: "stop", end: 1 },
        keep: ["grip"],
        blend: "deliberate",
      },
    ],
  });
