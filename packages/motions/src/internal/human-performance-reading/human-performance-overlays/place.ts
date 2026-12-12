import type {
  AutoMovieMotionHumanChannelClaim,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";

/**
 * Publish an overlay after placement verifies its channels.
 */
export function place(
  self: IHumanPerformanceState,
  person: IAutoMovieMotionHumanSegment.IPerson,
  segment: IAutoMovieMotionHumanSegment,
  channels: readonly AutoMovieMotionHumanChannelClaim[],
): void {
  const overlay: IAutoMovieMotionHumanSegment.IOverlay = Object.assign(
    segment,
    { channels },
  );
  self.riding[overlay.entry] = true;
  person.overlays.push(overlay);
}
