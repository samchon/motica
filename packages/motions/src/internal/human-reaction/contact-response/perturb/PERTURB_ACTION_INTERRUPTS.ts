import type { IAutoMovieMotionHumanPreparedCuts } from "@automovie/interface";

import { defineHumanCuts } from "../../../action-cuts/defineHumanCuts";

/**
 * Cancel table: a perturbation flows into a guard or a knockdown, as a
 * stagger does.
 */
export const PERTURB_ACTION_INTERRUPTS: IAutoMovieMotionHumanPreparedCuts =
  defineHumanCuts({
    rows: [
      { target: "guard", window: "fromStroke", blend: "smooth" },
      { target: "knockdown", window: "anytime", blend: "quick" },
    ],
  });
