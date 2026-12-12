import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../../law/AutoMovieMotionHumanRefusal";
import { humanMotionChannels } from "../../action-channels/humanMotionChannels";
import { hold as humanPerformanceContactsHold } from "../../human-contact-windows/human-performance-contacts/hold";
import { warnHumanRefusal } from "../../human-refusal-diagnostics/warnHumanRefusal";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { requireYielded as humanPerformanceOverlaysRequireYielded } from "./requireYielded";

/**
 * Place a prepared overlay on its carrier: the carrier must yield every
 * channel its tracks write.
 */
export function place(
  self: IHumanPerformanceState,
  person: IAutoMovieMotionHumanSegment.IPerson,
  carrier: IAutoMovieMotionHumanSegment,
  segment: IAutoMovieMotionHumanSegment,
): void {
  const overlay: IAutoMovieMotionHumanSegment.IOverlay = Object.assign(
    segment,
    { channels: humanMotionChannels(segment.motion) },
  );
  try {
    humanPerformanceOverlaysRequireYielded(
      carrier,
      overlay.name,
      overlay.channels,
    );
  } catch (error) {
    if (!(error instanceof AutoMovieMotionHumanRefusal)) throw error;
    warnHumanRefusal(error);
  }
  humanPerformanceContactsHold(person, overlay, true);
  self.riding[overlay.entry] = true;
  person.overlays.push(overlay);
}
