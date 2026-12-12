import type { IAutoMovieSolidMesh } from "@automovie/interface";

import { solidCyclePreparePolyline } from "../solid-cycle/solidCyclePreparePolyline";
import { solidCycleShift } from "../solid-cycle/solidCycleShift";
import type { ISolidMeshLoopState } from "./ISolidMeshLoopState";
import type { SolidMeshLoopChart } from "./SolidMeshLoopChart";

/** Copy one loop's chart and prepare its side, differences and box. */
export function solidMeshLoopState(
  loop: IAutoMovieSolidMesh.ILoop,
  period: number | undefined,
): ISolidMeshLoopState {
  const chart: SolidMeshLoopChart = {
    kind: loop.kind,
    chart: loop.chart.map(([x, y]: [number, number]): [number, number] => [
      x,
      y,
    ]),
  };
  const points: [number, number][] = chart.chart;
  const deltas: Float64Array = new Float64Array(2 * points.length);
  let low: number = Infinity;
  let high: number = -Infinity;
  let phase: number = points[0]?.[1] ?? 0;
  let first: number = phase;
  let last: number = phase;
  for (let k: number = 0; k < points.length; k++) {
    const a: [number, number] = points[k]!;
    const b: [number, number] = points[(k + 1) % points.length]!;
    deltas[2 * k] = b[0] - a[0];
    deltas[2 * k + 1] =
      solidCycleShift(b[1], a[1], period) - a[1];
    low = Math.min(low, a[0]);
    high = Math.max(high, a[0]);
    first = Math.min(first, phase);
    last = Math.max(last, phase);
    phase += deltas[2 * k + 1]!;
  }
  // The loop's phases unwrapped along its own walk: a box in phase exists
  // only when they stay inside half a period, so every point's nearest lift
  // is the one the segments read.
  const narrow: boolean = period === undefined || last - first < period / 2;
  return {
    chart,
    side: solidCyclePreparePolyline(chart, period),
    deltas,
    box: [
      low,
      high,
      narrow ? (first + last) / 2 : 0,
      narrow ? (last - first) / 2 : Infinity,
    ],
  };
}
