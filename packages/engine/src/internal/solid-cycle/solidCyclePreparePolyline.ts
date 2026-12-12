import type { IAutoMovieSolidCycle } from "@automovie/interface";

import type { ISolidCyclePrepared } from "./ISolidCyclePrepared";
import { solidCycleReadPolyline } from "./solidCycleReadPolyline";
import { solidCycleSpan } from "./solidCycleSpan";
import { solidCycleWindingEnd } from "./solidCycleWindingEnd";

/** Cache the chart invariants used by either cycle reader. */
export function prepareSolidCycleChart(
  cycle: Pick<IAutoMovieSolidCycle.ICycle, "kind" | "chart">,
  period: number | undefined,
): ISolidCyclePrepared {
  return cycle.kind === "hole" || cycle.kind === "island"
    ? { span: solidCycleSpan(cycle) }
    : {
        ends: cycle.chart.map((a, index) => {
          const raw = cycle.chart[(index + 1) % cycle.chart.length]!;
          return solidCycleWindingEnd(a, raw, period ?? 2 * Math.PI);
        }),
      };
}

/** Prepare repeated reads of a polygonal cycle. */
export function solidCyclePreparePolyline(
  cycle: Pick<IAutoMovieSolidCycle.ICycle, "kind" | "chart">,
  period: number | undefined,
): (u: number, v: number) => boolean {
  const prepared = prepareSolidCycleChart(cycle, period);
  return (u, v) => solidCycleReadPolyline(cycle, u, v, period, prepared);
}
