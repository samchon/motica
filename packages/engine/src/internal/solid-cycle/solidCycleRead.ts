import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieSolidCycle } from "@automovie/interface";

import type { ISolidCyclePrepared } from "./ISolidCyclePrepared";
import { solidCycleOn } from "./solidCycleOn";
import { solidCycleReadPolyline } from "./solidCycleReadPolyline";
import { solidCycleWindingCrossings } from "./solidCycleWindingCrossings";

/** Test a point against the cycle, using the exact owner where present. */
export function solidCycleRead(
  cycle: Pick<IAutoMovieSolidCycle.ICycle, "kind" | "chart" | "along">,
  u: number,
  v: number,
  period: number | undefined,
  prepared?: ISolidCyclePrepared,
): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
  const curve = cycle.along;
  if (curve === undefined || cycle.kind === "hole" || cycle.kind === "island")
    return { success: true, value: solidCycleReadPolyline(cycle, u, v, period, prepared) };
  let count: number = 0;
  for (const crossing of solidCycleWindingCrossings(cycle, v, period, prepared)) {
    let on = prepared?.on?.[crossing.index];
    if (on === undefined) {
      const at = solidCycleOn(
        curve,
        cycle.chart[crossing.index]!,
        cycle.chart[(crossing.index + 1) % cycle.chart.length]!,
      );
      if (!at.success) return at;
      on = at.value;
    }
    let station: number = crossing.chordStation;
    if (on) {
      const at = curve(crossing.nativePhase);
      if (!at.success) return at;
      station = at.value;
    }
    if (cycle.kind === "start" ? station <= u : station >= u) count++;
  }
  return { success: true, value: count % 2 === 1 };
}
