import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Keep the entering grip when repeating the same action at its end. */
export function prepareRepeatGripCut(family: string): IAutoMovieMotionHumanPreparedCuts {
  return defineHumanCuts({
    rows: [{ target: family, window: { start: 1, end: 1 }, keep: ["grip"] }],
  });
}
