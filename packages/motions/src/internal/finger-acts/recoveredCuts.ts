import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Stand or walk once the last contact has ended. */
export function recoveredCuts(window: string): IAutoMovieMotionHumanPreparedCuts {
  return defineHumanCuts({
    rows: [
      {
        target: "stand",
        window: { start: window, end: 1 },
        blend: "deliberate",
      },
      { target: "walk", window: { start: window, end: 1 }, blend: "deliberate" },
    ],
  });
}
