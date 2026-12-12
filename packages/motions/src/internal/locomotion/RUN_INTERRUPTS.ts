import type { IAutoMovieMotionHumanActionLaw } from "@automovie/interface";

import { RUN_BLEND } from "./RUN_BLEND";
import { RUN_TAKEOFF_BLEND } from "./RUN_TAKEOFF_BLEND";
import { WALK_SETTLED } from "./WALK_SETTLED";

/**
 * Cancel table: as a walk's, any step may be cut into another locomotion, and
 * a stand once both feet are down. A jump and a dunk take off from the
 * stride at any footfall, keeping the run's speed, so a run cut at a foot
 * contact (`leftHeelStrike3`) carries into the take-off instead of stopping
 * at its target first.
 */
export const RUN_INTERRUPTS: IAutoMovieMotionHumanActionLaw["interrupts"] = {
  stand: WALK_SETTLED,
  walk: [
    {
      window: { start: 0, end: 1 },
      kind: "inertialize",
      entry: 0,
      blend: RUN_BLEND,
    },
  ],
  run: [
    {
      window: { start: 0, end: 1 },
      kind: "inertialize",
      entry: 0,
      blend: RUN_BLEND,
    },
  ],
  jump: [
    {
      window: { start: 0, end: 1 },
      kind: "inertialize",
      entry: 0,
      blend: RUN_TAKEOFF_BLEND,
    },
  ],
  dunk: [
    {
      window: { start: 0, end: 1 },
      kind: "inertialize",
      entry: 0,
      blend: RUN_TAKEOFF_BLEND,
    },
  ],
  any: WALK_SETTLED,
};
