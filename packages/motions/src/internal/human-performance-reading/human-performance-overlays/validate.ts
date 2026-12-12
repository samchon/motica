import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";

import { AutoMovieMotionHumanRefusal } from "../../../law/AutoMovieMotionHumanRefusal";
import { warnHumanRefusal } from "../../human-refusal-diagnostics/warnHumanRefusal";
import { locate as humanPerformanceOverlaysLocate } from "./locate";
import { requireYielded as humanPerformanceOverlaysRequireYielded } from "./requireYielded";

/**
 * Check the active spans of carriers that specify their own channel
 * ownership. Placement can add or cut another action after admitting an
 * overlay.
 * Parameter person: The performer with every action and overlay placed.
 * When an overlay still running claims a channel the
 * new carrier needs.
 */
export function validate(person: IAutoMovieMotionHumanSegment.IPerson): void {
  const overlays: IAutoMovieMotionHumanSegment.IOverlay[] = [
    ...person.overlays,
  ].sort((a, b): number => a.entryTime - b.entryTime || a.entry - b.entry);
  let active: readonly IAutoMovieMotionHumanSegment.IOverlay[] = [];
  let cursor: number = 0;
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
        );
      } catch (error) {
        if (!(error instanceof AutoMovieMotionHumanRefusal)) throw error;
        warnHumanRefusal(humanPerformanceOverlaysLocate(person, overlay, error));
      }
    }
  }
}
