import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Stand or walk on with the taken prop still in the receiving grip. */
export const RECEIVE_TAKEN_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: { start: "taken", end: 1 },
        blend: "deliberate",
        keep: ["grip"],
      },
      {
        target: "walk",
        window: { start: "taken", end: 1 },
        blend: "deliberate",
        keep: ["grip"],
      },
    ],
  });
