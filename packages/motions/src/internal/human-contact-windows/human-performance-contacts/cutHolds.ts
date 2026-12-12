import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";

import type { ICutHolds } from "./ICutHolds";

/**
 * Read the active holds after a proposed cut and prepare their rollback.
 *
 * @param person The performer whose action was cut.
 * @param entry The cut action's schedule index.
 * @param end The inclusive film second where that action now ends.
 */
export function cutHolds(
  person: IAutoMovieMotionHumanSegment.IPerson,
  entry: number,
  end: number,
): ICutHolds {
  const remaining: IAutoMovieMotionHumanSegment.IHeld[] = [];
  const active: IAutoMovieMotionHumanSegment.IHeld[] = [];
  const reopened: IAutoMovieMotionHumanSegment.IHeld[] = [];
  for (const held of person.holds) {
    if (held.source?.entry === entry && held.start > end + 1e-9) continue;
    remaining.push(held);
    if (held.end > end + 1e-9 && held.takenBy === entry) {
      reopened.push(held);
      active.push(held);
    } else if (held.end === Infinity) active.push(held);
  }
  return { active, apply };

  function apply(): void {
    for (const held of reopened) {
      held.end = Infinity;
      held.riding = undefined;
      held.takenBy = undefined;
    }
    for (let i: number = 0; i < remaining.length; ++i)
      person.holds[i] = remaining[i]!;
    person.holds.length = remaining.length;
  }
}
