import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidMeshConstraints } from "../../geometry/AutoMovieEngineSolidMeshConstraints";
import { orientSolidChart } from "./orientSolidChart";
import { probeSolidMeshDistance } from "./probeSolidMeshDistance";
import { witnessSolidChartTriangle } from "./witnessSolidChartTriangle";

/*
 * A witnessed probe on the left of one boundary edge, null when that edge
 * admits no represented corridor, or a named arithmetic failure.
 */
export function probeSolidMeshCorridor(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  edges: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  edge: IAutoMovieSolidMeshConstraints.ISegment,
  period: number | undefined,
): IAutoMovieResult<Readonly<AutoMovieVector2Tuple> | null, IAutoMovieGeometryError, null> {
  const first: Readonly<AutoMovieVector2Tuple> = vertices.get(edge.a)!;
  const stored: Readonly<AutoMovieVector2Tuple> = vertices.get(edge.b)!;
  const end: Readonly<AutoMovieVector2Tuple> = [
    stored[0],
    stored[1] + edge.turn * (period ?? 0),
  ];
  const middle: Readonly<AutoMovieVector2Tuple> =
    AutoMovieEngineSolidMeshConstraints.midpoint(first, end);
  const dx: number = end[0] - first[0];
  const dy: number = end[1] - first[1];
  const length: number = Math.hypot(dx, dy);
  let clearance: number = length / 2;
  const own: string = AutoMovieEngineSolidMeshConstraints.key(edge);
  for (const other of edges) {
    const a: Readonly<AutoMovieVector2Tuple> = vertices.get(other.a)!;
    const b: Readonly<AutoMovieVector2Tuple> = vertices.get(other.b)!;
    const shifts: number[] = AutoMovieEngineSolidMeshConstraints.images(
      a[1],
      first[1],
      end[1],
      period,
    );
    for (const image of shifts) {
      const c: Readonly<AutoMovieVector2Tuple> = [
        a[0],
        a[1] + image * (period ?? 0),
      ];
      const d: Readonly<AutoMovieVector2Tuple> = [
        b[0],
        b[1] + (image + other.turn) * (period ?? 0),
      ];
      if (
        AutoMovieEngineSolidMeshConstraints.key(other) === own &&
        ((c[0] === first[0] &&
          c[1] === first[1] &&
          d[0] === end[0] &&
          d[1] === end[1]) ||
          (d[0] === first[0] &&
            d[1] === first[1] &&
            c[0] === end[0] &&
            c[1] === end[1]))
      )
        continue;
      clearance = Math.min(clearance, probeSolidMeshDistance(middle, c, d));
    }
  }
  // Another constraint through this edge's midpoint, or an edge too short to measure, leaves this edge no corridor.
  if (!(clearance > 0) || !(length > 0)) return { success: true, value: null };
  for (let attempt: number = 0; attempt < 64; attempt++) {
    const step: number = clearance / 4;
    const probe: Readonly<AutoMovieVector2Tuple> = [
      middle[0] - (dy / length) * step,
      middle[1] + (dx / length) * step,
    ];
    if (orientSolidChart(first, end, probe) > 0) {
      const witness: IAutoMovieResult<boolean, IAutoMovieGeometryError, null> = witnessSolidChartTriangle(
        vertices,
        edges,
        edge,
        probe,
        period,
      );
      if (!witness.success) return witness;
      if (witness.value) return { success: true, value: probe };
    }
    clearance /= 2;
  }
  return { success: true, value: null };
}
