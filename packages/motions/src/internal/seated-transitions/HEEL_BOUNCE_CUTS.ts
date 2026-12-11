import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../action-cuts/defineHumanCuts";

/** Cuts out of a heel bounce once the heel is down: a rise or another bounce. */
export const HEEL_BOUNCE_CUTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      { target: "rise", window: { start: "heelDown", end: 1 } },
      { target: "seatedHeelBounce", window: { start: "heelDown", end: 1 } },
    ],
  });
