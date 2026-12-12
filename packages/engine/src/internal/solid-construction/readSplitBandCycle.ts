import type { IAutoMovieSolidCycle } from "@automovie/interface";

import { solidCycleFoot } from "../solid-cycle/solidCycleFoot";
import type { IConstructionSplitBoundary } from "./IConstructionSplitBoundary";
import { mapNeighbourPhase } from "./mapNeighbourPhase";

/** Map a band's start back to the parent cut or to the adjacent band's seam. */
export function readSplitBandCycle(
  cycle: IAutoMovieSolidCycle.ICycle,
  host: number,
  cut: IConstructionSplitBoundary,
): IAutoMovieSolidCycle.ICycle {
  return {
    ...cycle,
    exact: {
      count: cycle.chart.length,
      across: (
        u: number,
        v: number,
        p: IAutoMovieSolidCycle.IFoot = solidCycleFoot(
          cycle,
          u,
          v,
          2 * Math.PI,
        ),
        n: IAutoMovieSolidCycle.INeighbour = cycle.neighbours[p.segment]!,
      ): ReturnType<IAutoMovieSolidCycle.IExact["across"]> => {
        const phase: number = mapNeighbourPhase(n, p.share);
        if (n.face !== host) return { success: true, value: { u: 0, v: phase } };
        const station = cut.at(phase);
        return station.success ? { ...station, value: { u: station.value, v: phase } } : station;
      },
    },
  };
}
