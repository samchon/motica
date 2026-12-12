import { refuseGeometry } from "../geometry-result/refuseGeometry";
import { mapGeometryFailureReason } from "../geometry-result/mapGeometryFailureReason";
import type {
  AutoMovieVector2Tuple,
  IAutoMovieResult,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshPlan,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidMeshConstraints } from "../../geometry/AutoMovieEngineSolidMeshConstraints";
import type { IInsertSolidMeshPointsHit } from "./IInsertSolidMeshPointsHit";
import { insertSolidMeshPointsAdmitted } from "./insertSolidMeshPointsAdmitted";
import { insertSolidMeshPointsCavity } from "./insertSolidMeshPointsCavity";
import { insertSolidMeshPointsDescribe } from "./insertSolidMeshPointsDescribe";
import { insertSolidMeshPointsLocate } from "./insertSolidMeshPointsLocate";
import { insertSolidMeshPointsSide } from "./insertSolidMeshPointsSide";
import { solidMeshTriangleEdgeKey } from "./solidMeshTriangleEdgeKey";

export function insertSolidMeshPoints(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  constraints: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  triangles: readonly IAutoMovieSolidMeshPlan.ITriangle[],
  keeps: (u: number, v: number) => boolean,
  period?: number,
  indexed: boolean = false,
): IAutoMovieResult<IAutoMovieSolidMeshPlan.ITriangle[], IAutoMovieGeometryError, null> {
  if (period !== undefined && period <= 0)
    return refuseGeometry("mesh", "interior insertion needs a positive period");
  const constrained: Set<number> = new Set(
    constraints.flatMap(
      (edge: IAutoMovieSolidMeshConstraints.ISegment): number[] => [
        edge.a,
        edge.b,
      ],
    ),
  );
  const sourceEdges: Set<string> = new Set(
    constraints.map((edge: IAutoMovieSolidMeshConstraints.ISegment): string =>
      AutoMovieEngineSolidMeshConstraints.turnKey(edge.a, edge.b, edge.turn),
    ),
  );
  let result: IAutoMovieSolidMeshPlan.ITriangle[] = triangles.map(
    (
      triangle: IAutoMovieSolidMeshPlan.ITriangle,
    ): IAutoMovieSolidMeshPlan.ITriangle => ({
      vertices: [...triangle.vertices],
      lifts: [...triangle.lifts],
    }),
  );
  const present: Set<number> = new Set(
    result.flatMap(
      (triangle: IAutoMovieSolidMeshPlan.ITriangle): number[] =>
        triangle.vertices,
    ),
  );
  for (const entry of vertices) {
    const [id, point]: [number, Readonly<AutoMovieVector2Tuple>] = entry;
    if (present.has(id) || constrained.has(id) || !keeps(point[0], point[1]))
      continue;
    const located: IAutoMovieResult<IInsertSolidMeshPointsHit[], IAutoMovieGeometryError, null> = insertSolidMeshPointsLocate(
      vertices,
      result,
      point,
      period,
    );
    const hits: IInsertSolidMeshPointsHit[] = !located.success
      ? []
      : located.value;

    /*
     * A named refusal with the inserted point and the triangles that located
     * it.
     */
    function refuse(failure: string | IAutoMovieResult.IFailure<null, IAutoMovieGeometryError>): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
      const describe = (detail: string): string => insertSolidMeshPointsDescribe(
          detail,
          vertices,
          result,
          hits,
          id,
          point,
          period,
          indexed,
        );
      return typeof failure === "string"
        ? refuseGeometry("mesh", describe(failure), { path: "$input.vertices", value: id })
        : mapGeometryFailureReason(failure, describe);
    }
    if (!located.success) return refuse(located);
    if (hits.length === 0 || hits.length > 2)
      return refuse(
        "kept interior point has no unique manifold containing population",
      );

    // A zero sign names the side the point lies on; a strict interior point has none.
    const onEdges: number[] = hits.map(
      (hit: IInsertSolidMeshPointsHit): number =>
        hit.signs.findIndex((sign: number): boolean => sign === 0),
    );
    if (hits.length === 1 && onEdges[0] !== -1)
      return refuse(
        "interior point hits an unshared boundary without an authoritative subdivision",
      );
    if (
      hits.length === 2 &&
      (onEdges.some((edge: number): boolean => edge === -1) ||
        solidMeshTriangleEdgeKey(result[hits[0]!.index]!, onEdges[0]!) !==
          solidMeshTriangleEdgeKey(result[hits[1]!.index]!, onEdges[1]!))
    )
      return refuse("interior point does not share one original diagonal");
    if (
      hits.length === 2 &&
      sourceEdges.has(solidMeshTriangleEdgeKey(result[hits[0]!.index]!, onEdges[0]!))
    )
      return refuse(
        "interior point needs an authoritative source-edge subdivision",
      );

    // Both triangles must meet the point in one sheet: the diagonal's first endpoint in one is the second in the other, both relative to the point.
    if (hits.length === 2) {
      const first: IAutoMovieSolidMeshPlan.ITriangle = result[hits[0]!.index]!;
      const second: IAutoMovieSolidMeshPlan.ITriangle = result[hits[1]!.index]!;
      if (
        first.lifts[onEdges[0]!]! - hits[0]!.lift !==
        second.lifts[(onEdges[1]! + 1) % 3]! - hits[1]!.lift
      )
        return refuse(
          "interior point meets one diagonal in incompatible point sheets",
        );
    }

    // Every side but the one the point lies on joins the point: three triangles inside, two on each side of a diagonal.
    const made: IAutoMovieSolidMeshPlan.ITriangle[] = [];
    for (let h: number = 0; h < hits.length; h++)
      for (let k: number = 0; k < 3; k++) {
        if (k === onEdges[h]) continue;
        const triangle: IAutoMovieResult<IAutoMovieSolidMeshPlan.ITriangle, IAutoMovieGeometryError, null> =
          insertSolidMeshPointsSide(
            result[hits[h]!.index]!,
            hits[h]!,
            k,
            id,
            point,
            period,
            indexed,
          );
        if (!triangle.success) return refuse(triangle);
        made.push(triangle.value);
      }
    const split: Set<number> = new Set(
      hits.map((hit: IInsertSolidMeshPointsHit): number => hit.index),
    );
    const thin: boolean = made.some(
      (triangle: IAutoMovieSolidMeshPlan.ITriangle): boolean =>
        !insertSolidMeshPointsAdmitted(
          vertices,
          {
            a: triangle.vertices[1]!,
            b: triangle.vertices[2]!,
            first: triangle.lifts[1]!,
            last: triangle.lifts[2]!,
          },
          point,
          period,
          indexed,
        ),
    );
    const expanded: IAutoMovieResult<IAutoMovieSolidMeshPlan.ITriangle[] | null, IAutoMovieGeometryError, null> = insertSolidMeshPointsCavity(
      vertices,
      result,
      hits,
      sourceEdges,
      id,
      point,
      period,
      indexed,
    );
    // Only a thin split needs its cavity, so only a thin split's cavity can refuse; a strict split stands where its Delaunay cavity
    // cannot be represented.
    if (!expanded.success && thin) return refuse(expanded);
    // A strict cavity cannot cross a source constraint or erase an original point. Keep
    // the exact split in that case; the planner reads its constraint region for membership.
    result =
      (expanded.success ? expanded.value : null) ??
      result
        .filter(
          (_: IAutoMovieSolidMeshPlan.ITriangle, index: number): boolean =>
            !split.has(index),
        )
        .concat(made);
    present.add(id);
  }
  return { success: true, value: result };
}
