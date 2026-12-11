import type {
  IAutoMovieMotionHumanCut,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";

/** Cut into standing, putting down or handing over at the last footfall. */
export const CARRY_INTERRUPTS: IAutoMovieMotionHumanPrepared["interrupts"] =
  defineHumanCuts({
    rows: (["stand", "putDown", "handOver"] as const).map(
      (target): IAutoMovieMotionHumanCut.IRow => ({
        target,
        window: { start: "lastFootfall", end: 1 },
        blend: 0.3,
      }),
    ),
  });
