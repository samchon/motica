import type { IAutoMovieSolidCycle } from "@automovie/interface";

import type { ISolidCyclePrepared } from "./ISolidCyclePrepared";
import { solidCycleCrossed } from "./solidCycleCrossed";
import { solidCycleShift } from "./solidCycleShift";
import { solidCycleSpan } from "./solidCycleSpan";
import { solidCycleWindingCrossings } from "./solidCycleWindingCrossings";

/** Read a polygonal cycle, including winding cycles on a periodic face. */
export function solidCycleReadPolyline(
  cycle: Pick<IAutoMovieSolidCycle.ICycle, "kind" | "chart">,
  u: number,
  v: number,
  period: number | undefined,
  prepared?: ISolidCyclePrepared,
): boolean {
  if (cycle.kind === "hole" || cycle.kind === "island") {
    const [low, high] = prepared?.span ?? solidCycleSpan(cycle);
    const w: number = solidCycleShift(v, (low + high) / 2, period);
    let inside: boolean = solidCycleCrossed(cycle, u, w);
    if (period !== undefined && period > 0)
      for (
        let k: number = 1;
        !inside && (w - k * period >= low || w + k * period <= high);
        k++
      )
        inside =
          (w - k * period >= low && solidCycleCrossed(cycle, u, w - k * period)) ||
          (w + k * period <= high && solidCycleCrossed(cycle, u, w + k * period));
    return cycle.kind === "island" ? inside : !inside;
  }
  let count: number = 0;
  for (const crossing of solidCycleWindingCrossings(cycle, v, period, prepared))
    if (cycle.kind === "start" ? crossing.chordStation <= u : crossing.chordStation >= u)
      count++;
  return count % 2 === 1;
}
