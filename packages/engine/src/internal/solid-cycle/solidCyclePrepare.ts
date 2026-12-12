import type { IAutoMovieGeometryError, IAutoMovieResult, IAutoMovieSolidCycle } from "@automovie/interface";

import { prepareSolidCycleChart } from "./solidCyclePreparePolyline";
import { solidCycleOn } from "./solidCycleOn";
import { solidCycleRead } from "./solidCycleRead";

/** Cache the exact winding segments for repeated queries on one chart. */
export function solidCyclePrepare(
  cycle: Pick<IAutoMovieSolidCycle.ICycle, "kind" | "chart" | "along">,
  period: number | undefined,
): IAutoMovieResult<(u: number, v: number) => ReturnType<typeof solidCycleRead>, IAutoMovieGeometryError, null> {
  const prepared = prepareSolidCycleChart(cycle, period);
  const curve = cycle.along;
  if (curve !== undefined && prepared.ends !== undefined) {
    const on: boolean[] = [];
    for (const [index, a] of cycle.chart.entries()) {
      const checked = solidCycleOn(curve, a, cycle.chart[(index + 1) % cycle.chart.length]!);
      if (!checked.success) return checked;
      on.push(checked.value);
    }
    prepared.on = on;
  }
  return { success: true, value: (u, v) => solidCycleRead(cycle, u, v, period, prepared) };
}
