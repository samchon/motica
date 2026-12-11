import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Stand or walk once the last held beat ends. */
export function recoveryCuts(start: string): IAutoMovieMotionHumanPreparedCuts {
  return defineHumanCuts({
    rows: [
      { target: "stand", window: { start, end: 1 }, blend: "deliberate" },
      { target: "walk", window: { start, end: 1 }, blend: "deliberate" },
    ],
  });
}
