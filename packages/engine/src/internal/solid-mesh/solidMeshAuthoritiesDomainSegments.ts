import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { mapGeometryFailureReason } from "../geometry-result/mapGeometryFailureReason";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMesh,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { solidMeshAuthoritiesCollect } from "./solidMeshAuthoritiesCollect";

export function solidMeshAuthoritiesDomainSegments(
  mesh: IAutoMovieSolidMesh.IMesh,
  input: IAutoMovieSolidMesh.IFace,
  chart: Map<number, Readonly<AutoMovieVector2Tuple>>,
  period: number | undefined,
): IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> {
  const declared: IAutoMovieSolidMesh.ILoop[] | undefined = input.domainLoops;
  if (declared === undefined) return { success: true, value: [] };
  const loops: readonly IAutoMovieSolidMesh.ILoop[] = declared;
  if (loops.length === 0) return { success: true, value: [] };
  const segments: IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> = solidMeshAuthoritiesCollect(mesh, loops, chart, period);
  if (!segments.success)
    return mapGeometryFailureReason(segments, (reason) => `face domain authorities: ${reason}`);
  const low: number = input.stations[0]!;
  const high: number = input.stations[input.stations.length - 1]!;
  const first: number = input.phases[0]!;
  const last: number = input.phases[input.phases.length - 1]!;
  for (const loop of loops) {
    if (
      period === undefined
        ? loop.kind !== "island"
        : loop.kind !== "start" && loop.kind !== "end"
    )
      return refuseGeometry("mesh", "face domain authorities need a rectangle perimeter or actual periodic start/end role");
    for (const p of loop.chart)
      if (
        p[0] < low ||
        p[0] > high ||
        (period === undefined && (p[1] < first || p[1] > last)) ||
        (period !== undefined &&
          p[0] !== (loop.kind === "start" ? low : high))
      )
        return refuseGeometry("mesh", "face domain authority is outside its declared sampling side");
  }
  for (const edge of segments.value) {
    const a: Readonly<AutoMovieVector2Tuple> = chart.get(edge.a)!;
    const b: Readonly<AutoMovieVector2Tuple> = chart.get(edge.b)!;
    if (
      !(
        (a[0] === low && b[0] === low) ||
        (a[0] === high && b[0] === high) ||
        (period === undefined &&
          ((a[1] === first && b[1] === first) ||
            (a[1] === last && b[1] === last)))
      )
    )
      return refuseGeometry("mesh", "face domain authority segment crosses the original domain interior");
  }
  return segments;
}
