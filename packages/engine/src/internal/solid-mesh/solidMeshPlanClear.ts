import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { orientSolidChart } from "../solid-chart-mesh/orientSolidChart";
import { isOnSolidChartSegment } from "../solid-construction/isOnSolidChartSegment";
import { solidMeshConstraintsImages } from "./solidMeshConstraintsImages";
import { solidMeshConstraintsKey } from "./solidMeshConstraintsKey";

/** Refuse third vertices, edge crossings and coincident diagonals. */
export function solidMeshPlanClear(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  edges: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  candidate: IAutoMovieSolidMeshConstraints.ISegment,
  period: number | undefined,
): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
  const a: Readonly<AutoMovieVector2Tuple> = vertices.get(candidate.a)!;
  const stored: Readonly<AutoMovieVector2Tuple> = vertices.get(candidate.b)!;
  const b: Readonly<AutoMovieVector2Tuple> = [
    stored[0],
    stored[1] + candidate.turn * (period ?? 0),
  ];
  if (a[0] === b[0] && a[1] === b[1]) return { success: true, value: false };
  for (const entry of vertices) {
    const [id, point]: [number, Readonly<AutoMovieVector2Tuple>] = entry;
    const shifts: number[] = solidMeshConstraintsImages(
      point[1],
      a[1],
      b[1],
      period,
    );
    for (const turn of shifts) {
      if (
        (id === candidate.a && turn === 0) ||
        (id === candidate.b && turn === candidate.turn)
      )
        continue;
      const lifted: Readonly<AutoMovieVector2Tuple> = [
        point[0],
        point[1] + turn * (period ?? 0),
      ];
      if (isOnSolidChartSegment(a, b, lifted))
        return { success: true, value: false };
    }
  }
  for (const edge of edges) {
    if (
      solidMeshConstraintsKey(edge) ===
      solidMeshConstraintsKey(candidate)
    )
      return { success: true, value: false };
    const first: Readonly<AutoMovieVector2Tuple> = vertices.get(edge.a)!;
    const last: Readonly<AutoMovieVector2Tuple> = vertices.get(edge.b)!;
    const shifts: number[] = solidMeshConstraintsImages(
      first[1],
      a[1],
      b[1],
      period,
    );
    for (const turn of shifts) {
      const c: Readonly<AutoMovieVector2Tuple> = [
        first[0],
        first[1] + turn * (period ?? 0),
      ];
      const d: Readonly<AutoMovieVector2Tuple> = [
        last[0],
        last[1] + (turn + edge.turn) * (period ?? 0),
      ];
      if (
        orientSolidChart(a, b, c) * orientSolidChart(a, b, d) < 0 &&
        orientSolidChart(c, d, a) * orientSolidChart(c, d, b) < 0
      )
        return { success: true, value: false };
    }
  }
  return { success: true, value: true };
}
