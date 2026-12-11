import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** The cut from a settled rope hold into a traverse, keeping the grip. */
export const ROPE_TRAVERSE_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      {
        target: "ropeTraverse",
        window: { start: "settle", end: 1 },
        keep: ["grip"],
      },
    ],
  });
