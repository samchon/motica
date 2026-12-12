import type { IAutoMovieSolidCycle } from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IConstructionSplitBoundary } from "./IConstructionSplitBoundary";
import { mapNeighbourPhase } from "./mapNeighbourPhase";

/** Keep and cross the new boundary at the query's native host phase. */
export function readSplitParentCycle(
  cycle: IAutoMovieSolidCycle.ICycle,
  cut: IConstructionSplitBoundary,
): IAutoMovieSolidCycle.ICycle {
  const turn: number = 2 * Math.PI;
  const phases: number[] = cycle.chart.map(
    (p: [number, number]): number => p[1],
  );
  const first: number = phases[0]!;
  const count: number = phases.length;

  /**
   * Locate the arc segment containing the phase, including the closing edge.
   */
  function foot(u: number, v: number): ReturnType<NonNullable<IAutoMovieSolidCycle.IExact["foot"]>> {
    const station = cut.at(v);
    if (!station.success) return station;
    const phase: number = v - turn * Math.floor((v - first) / turn);
    let lo: number = 0;
    let hi: number = count;
    while (hi - lo > 1) {
      const mid: number = Math.floor((lo + hi) / 2);
      if (phase < phases[mid]!) hi = mid;
      else lo = mid;
    }
    const a: number = phases[lo]!;
    const b: number = phases[hi] ?? first + turn;
    return { ...station, value: {
      segment: lo,
      share: Math.max(0, Math.min(1, (phase - a) / (b - a))),
      distance: Math.abs(u - station.value),
    } };
  }
  return {
    ...cycle,
    along: cut.at,
    exact: {
      count,
      kept(u: number, v: number): ReturnType<NonNullable<IAutoMovieSolidCycle.IExact["kept"]>> {
        const at = cut.at(v);
        return at.success ? { ...at, value: cut.out * (u - at.value) <= 0 } : at;
      },
      foot,
      across(u, v, p, n): ReturnType<IAutoMovieSolidCycle.IExact["across"]> {
        const selected = p === undefined ? foot(u, v) : { success: true as const, value: p };
        if (!selected.success) return selected;
        const neighbour = n ?? cycle.neighbours[selected.value.segment];
        if (neighbour === undefined || neighbour === null)
          return refuseGeometry("construction", "The split boundary segment has no adjoining cycle.", {
            path: "$input.cycle.neighbours",
            value: selected.value.segment,
          });
        return { ...selected, value: { u: 0, v: mapNeighbourPhase(neighbour, selected.value.share) } };
      },
    },
  };
}
