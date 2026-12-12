import type { IAutoMovieMotionHumanPreparedTrack } from "@automovie/interface";

import { findHumanProp } from "../action-placement";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type { Action } from "./place-human-driven-props/Action";
import type { IPropWrites } from "./place-human-driven-props/IPropWrites";

/** Release paths an action no longer displays after replacement or refusal. */
export function clearHumanDrivenProps(
  self: Pick<IHumanPerformanceState, "props" | "index">,
  action: Action,
  previous: readonly IAutoMovieMotionHumanPreparedTrack[],
  kept?: readonly IPropWrites[],
): void {
  for (const track of previous) {
    if (track.type !== "prop" ||
        kept?.some(({ state }: IPropWrites): boolean => state.prop.subject === track.prop))
      continue;
    findHumanProp(self, track.prop)?.driven?.replace(action, []);
  }
}
