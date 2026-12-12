import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { isOnSolidChartSegment } from "../solid-construction/isOnSolidChartSegment";
import { orientSolidChart } from "./orientSolidChart";
import { solidChartCrosses } from "./solidChartCrosses";
import { solidChartImages } from "./solidChartImages";

export function witnessSolidChartTriangle(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  edges: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  edge: IAutoMovieSolidMeshConstraints.ISegment,
  probe: Readonly<AutoMovieVector2Tuple>,
  period?: number,
): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
  const a: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(edge.a);
  const stored: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(
    edge.b,
  );
  if (a === undefined || stored === undefined)
    return refuseGeometry("mesh", "probe edge has an unavailable original endpoint");
  const b: Readonly<AutoMovieVector2Tuple> = [
    stored[0],
    stored[1] + edge.turn * (period ?? 0),
  ];
  const side: number = orientSolidChart(a, b, probe);
  if (side === 0) return { success: true, value: false };
  const first: Readonly<AutoMovieVector2Tuple> = side > 0 ? a : b;
  const second: Readonly<AutoMovieVector2Tuple> = side > 0 ? b : a;
  const minimum: number = Math.min(a[1], b[1], probe[1]);
  const maximum: number = Math.max(a[1], b[1], probe[1]);
  if (
    period !== undefined &&
    (period <= 0 || maximum - minimum > period * (1 + 16 * Number.EPSILON))
  )
    return { success: true, value: false };
  const middle: number =
    minimum === maximum ? minimum : minimum / 2 + maximum / 2;
  const incident: Set<number> = new Set(
    edges.flatMap(
      (boundary: IAutoMovieSolidMeshConstraints.ISegment): number[] => [
        boundary.a,
        boundary.b,
      ],
    ),
  );
  for (const entry of vertices) {
    const [id, point]: [number, Readonly<AutoMovieVector2Tuple>] = entry;
    if (!incident.has(id)) continue;
    const shifts: number[] = solidChartImages(point[1], middle, period);
    for (const lift of shifts) {
      if (
        (id === edge.a && lift === 0) ||
        (id === edge.b && lift === edge.turn)
      )
        continue;
      const lifted: Readonly<AutoMovieVector2Tuple> = [
        point[0],
        point[1] + lift * (period ?? 0),
      ];
      if (
        orientSolidChart(first, second, lifted) >= 0 &&
        orientSolidChart(second, probe, lifted) >= 0 &&
        orientSolidChart(probe, first, lifted) >= 0
      )
        return { success: true, value: false };
    }
  }
  for (const boundary of edges) {
    const c0: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(
      boundary.a,
    );
    const storedD: Readonly<AutoMovieVector2Tuple> | undefined = vertices.get(
      boundary.b,
    );
    if (c0 === undefined || storedD === undefined)
      return refuseGeometry("mesh", "probe constraint has an unavailable original endpoint");
    const d0: Readonly<AutoMovieVector2Tuple> = [
      storedD[0],
      storedD[1] + boundary.turn * (period ?? 0),
    ];
    const centre: number = c0[1] === d0[1] ? c0[1] : c0[1] / 2 + d0[1] / 2;
    const shifts: number[] = solidChartImages(centre, middle, period);
    for (const lift of shifts) {
      const c: Readonly<AutoMovieVector2Tuple> = [
        c0[0],
        c0[1] + lift * (period ?? 0),
      ];
      const d: Readonly<AutoMovieVector2Tuple> = [
        storedD[0],
        storedD[1] + (lift + boundary.turn) * (period ?? 0),
      ];
      if (
        solidChartCrosses(a, probe, c, d) ||
        solidChartCrosses(b, probe, c, d) ||
        isOnSolidChartSegment(c, d, probe)
      )
        return { success: true, value: false };
    }
  }
  return { success: true, value: true };
}
