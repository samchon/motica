import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";

import { composeHumanPerson } from "../../frame-composition/composeHumanPerson";
import { cutHolds } from "../../human-contact-windows/human-performance-contacts/cutHolds";
import { recordHumanRefusal } from "../../human-refusal-diagnostics/recordHumanRefusal";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { locate as humanPerformanceOverlaysLocate } from "./locate";
import { requireYielded as humanPerformanceOverlaysRequireYielded } from "./requireYielded";
import { isHumanMotionAbort } from "../../human-refusal-diagnostics/humanMotionAbort";

/**
 * Check the active spans of carriers that specify their own channel
 * ownership. Placement can add or cut another action after admitting an
 * overlay.
 * Parameter person: The performer with every action and overlay placed.
 * When an overlay still running claims a channel the
 * new carrier needs.
 */
export function validate(
  person: IAutoMovieMotionHumanSegment.IPerson,
  state?: Pick<IHumanPerformanceState, "diagnostics" | "clipped">,
): void {
  const overlays: IAutoMovieMotionHumanSegment.IOverlay[] = [
    ...person.overlays,
  ].sort((a, b): number => a.entryTime - b.entryTime || a.entry - b.entry);
  let active: readonly IAutoMovieMotionHumanSegment.IOverlay[] = [];
  let cursor: number = 0;
  let clipped: boolean = false;
  for (const [index, carrier] of person.segments.entries()) {
    const next: number = person.segments[index + 1]?.entryTime ?? Infinity;
    if (next <= carrier.entryTime || carrier.motion.yields === undefined)
      continue;

    while (cursor < overlays.length && overlays[cursor]!.entryTime < next) {
      const overlay: IAutoMovieMotionHumanSegment.IOverlay =
        overlays[cursor++]!;
      if (overlay.end > carrier.entryTime + 1e-9) active = [...active, overlay];
    }
    active = active.filter(
      (overlay: IAutoMovieMotionHumanSegment.IOverlay): boolean =>
        overlay.end > carrier.entryTime + 1e-9,
    );
    for (const overlay of active) {
      const start: number = Math.max(carrier.entryTime, overlay.entryTime);
      const end: number = Math.min(next, overlay.end);
      if (end <= start + 1e-9) continue;

      try {
        humanPerformanceOverlaysRequireYielded(
          carrier,
          overlay.name,
          overlay.channels,
          { start, end },
        );
      } catch (error) {
        if (!(isHumanMotionAbort(error))) throw error;
        recordHumanRefusal(
          state ?? {},
          humanPerformanceOverlaysLocate(person, overlay, error),
          start,
          overlay.context.entry.posture.root,
        );
        // Preserve the admitted prefix and release the channels before the
        // next carrier uses them. A receipt past the refusal never plays.
        overlay.end = start;
        state!.clipped[overlay.entry] = start;
        cutHolds(person, overlay.entry, start).apply();
        clipped = true;
      }
    }
  }
  if (clipped) composeHumanPerson(person);
}
