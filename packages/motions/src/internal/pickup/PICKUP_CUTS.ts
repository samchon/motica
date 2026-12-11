import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Preserve the grip when a cut follows the completed lift. */
export const PICKUP_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: { start: 0, end: "gripClosed" },
        blend: "deliberate",
      },
      {
        target: "stand",
        window: { start: "lifted", end: 1 },
        blend: "deliberate",
        keep: ["grip"],
      },
      {
        target: "walk",
        window: { start: "lifted", end: 1 },
        blend: "deliberate",
        keep: ["grip"],
      },
    ],
  });
