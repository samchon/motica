import { mapGeometryFailureReason } from "../geometry-result/mapGeometryFailureReason";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshIncidence,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { orientSolidChart } from "../solid-chart-mesh/orientSolidChart";
import { probeSolidMesh } from "../solid-chart-mesh/probeSolidMesh";
import type { ISolidMeshPlanComponent } from "./ISolidMeshPlanComponent";
import { solidMeshIncidenceWalks } from "./solidMeshIncidenceWalks";
import { solidMeshPlanCentroid } from "./solidMeshPlanCentroid";

/**
 * Read the kept left boundary components.
 *
 * Exact ray parity tells finite outer walks from holes.
 */
export function solidMeshPlanComponents(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  edges: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  keeps: (u: number, v: number) => boolean,
  period: number | undefined,
): IAutoMovieResult<ISolidMeshPlanComponent[], IAutoMovieGeometryError, null> {
  const walks: IAutoMovieResult<IAutoMovieSolidMeshIncidence.IWalk[], IAutoMovieGeometryError, null> =
    solidMeshIncidenceWalks(vertices, edges, period);
  if (!walks.success) return walks;
  const result: ISolidMeshPlanComponent[] = [];
  for (const walk of walks.value) {
    const points: Readonly<AutoMovieVector2Tuple>[] = walk.vertices.map(
      (id: number, index: number): Readonly<AutoMovieVector2Tuple> => [
        vertices.get(id)![0],
        vertices.get(id)![1] + walk.lifts[index]! * (period ?? 0),
      ],
    );
    if (
      walk.winding === 0 &&
      points.length === 3 &&
      new Set(walk.vertices).size === 3 &&
      orientSolidChart(points[0]!, points[1]!, points[2]!) > 0
    ) {
      const strict: IAutoMovieResult<Readonly<AutoMovieVector2Tuple>, IAutoMovieGeometryError, null> =
        solidMeshPlanCentroid(points);
      if (!strict.success)
        return mapGeometryFailureReason(strict, (reason) =>
          `arrangement face: ${reason}; original vertices ${walk.vertices.join("/")}; cover ${JSON.stringify(points)}`,
        );
    }
    const probed: IAutoMovieResult<Readonly<AutoMovieVector2Tuple>, IAutoMovieGeometryError, null> =
      probeSolidMesh(vertices, edges, walk, period);
    if (!probed.success) return probed;
    const probe: Readonly<AutoMovieVector2Tuple> = probed.value;
    if (!keeps(probe[0], probe[1])) continue;
    let inside: boolean = false;
    if (walk.winding === 0)
      for (let k: number = 0; k < points.length; k++) {
        const a: Readonly<AutoMovieVector2Tuple> = points[k]!;
        const b: Readonly<AutoMovieVector2Tuple> =
          points[(k + 1) % points.length]!;
        if (
          a[1] > probe[1] !== b[1] > probe[1] &&
          orientSolidChart(a, b, probe) * (b[1] > a[1] ? 1 : -1) > 0
        )
          inside = !inside;
      }
    result.push({ walk, outer: walk.winding === 0 && inside });
  }
  return { success: true, value: result };
}
