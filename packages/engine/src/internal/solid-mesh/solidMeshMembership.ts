import type {
  IAutoMovieSolidCycle,
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import { solidCycleCentre } from "../solid-cycle/solidCycleCentre";
import { solidCycleFoot } from "../solid-cycle/solidCycleFoot";
import { solidCycleReadPolyline } from "../solid-cycle/solidCycleReadPolyline";

/**
 * Explain a failed reading against the unchanged polyline source.
 *
 * Reads no further surface jet and does not alter admission.
 */
export function solidMeshMembership(
  input: IAutoMovieSolidMesh.IFace,
  source: (u: number, v: number) => boolean,
  u: number,
  v: number,
): IAutoMovieSolidMesh.IMembership {
  const loops: IAutoMovieSolidMesh.IMembershipLoop[] = input.loops.map(
    (
      loop: IAutoMovieSolidMesh.ILoop,
      index: number,
    ): IAutoMovieSolidMesh.IMembershipLoop => {
      const kept: boolean = solidCycleReadPolyline(
        loop,
        u,
        v,
        input.surface.period,
      );
      const foot: IAutoMovieSolidCycle.IFoot | null = kept
        ? null
        : solidCycleFoot(loop, u, v, input.surface.period);
      const [centerU, centerV] = solidCycleCentre(loop);
      const edge: IAutoMovieSolidCycle.IChartPoint[] = [];
      if (foot !== null)
        for (const [a, b] of [
          loop.chart[foot.segment]!,
          loop.chart[(foot.segment + 1) % loop.chart.length]!,
        ])
          edge.push({ u: a, v: b });
      return {
        index,
        kind: loop.kind,
        kept,
        centre: { u: centerU, v: centerV },
        foot,
        edge,
      };
    },
  );
  return {
    query: { u, v },
    source: source(u, v),
    residual: false,
    stationDomain: { start: input.stations[0]!, end: input.stations[input.stations.length - 1]! },
    phaseDomain: { start: input.phases[0]!, end: input.phases[input.phases.length - 1]! },
    period: input.surface.period,
    loops,
  };
}
