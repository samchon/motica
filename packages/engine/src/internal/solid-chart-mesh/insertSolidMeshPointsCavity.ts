import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshPlan,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidMeshConstraints } from "../../geometry/AutoMovieEngineSolidMeshConstraints";
import type { IInsertSolidMeshPointsBoundary } from "./IInsertSolidMeshPointsBoundary";
import type { IInsertSolidMeshPointsHit } from "./IInsertSolidMeshPointsHit";
import { incircleSolidChart } from "./incircleSolidChart";
import { insertSolidMeshPointsAdmitted } from "./insertSolidMeshPointsAdmitted";
import { solidMeshTriangleEdgeKey } from "./solidMeshTriangleEdgeKey";

/*
 * Bowyer and Watson's cavity of the point within the split: the unconstrained
 * neighbours whose circumcircles hold it, and those a visible, representable
 * insertion fan needs. Null where the fan cannot be represented.
 */
export function insertSolidMeshPointsCavity(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  triangles: readonly IAutoMovieSolidMeshPlan.ITriangle[],
  hits: readonly IInsertSolidMeshPointsHit[],
  constraints: ReadonlySet<string>,
  id: number,
  point: Readonly<AutoMovieVector2Tuple>,
  period: number | undefined,
  indexed: boolean,
): IAutoMovieResult<IAutoMovieSolidMeshPlan.ITriangle[] | null, IAutoMovieGeometryError, null> {
  const adjacency: Map<string, number[]> = new Map();
  for (let index: number = 0; index < triangles.length; index++)
    for (let k: number = 0; k < 3; k++) {
      const identity: string = solidMeshTriangleEdgeKey(triangles[index]!, k);
      const owners: number[] = adjacency.get(identity) ?? [];
      owners.push(index);
      if (owners.length > 2)
        return refuseGeometry("mesh", "interior cavity needs manifold original diagonal incidence");
      adjacency.set(identity, owners);
    }
  const selected: Map<number, Pick<IInsertSolidMeshPointsHit, "index" | "lift">> = new Map();
  const boundary: Map<string, IInsertSolidMeshPointsBoundary> = new Map();
  const pending: IInsertSolidMeshPointsBoundary[] = [];
  function add(hit: Pick<IInsertSolidMeshPointsHit, "index" | "lift">): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
    const previousHit: Pick<IInsertSolidMeshPointsHit, "index" | "lift"> | undefined = selected.get(
      hit.index,
    );
    if (previousHit !== undefined)
      return previousHit.lift === hit.lift
        ? { success: true, value: null }
        : refuseGeometry("mesh", "interior cavity wraps into incompatible point sheets");
    selected.set(hit.index, hit);
    const triangle: IAutoMovieSolidMeshPlan.ITriangle = triangles[hit.index]!;
    for (let k: number = 0; k < 3; k++) {
      const next: number = (k + 1) % 3;
      const edge: IInsertSolidMeshPointsBoundary = {
        a: triangle.vertices[k]!,
        b: triangle.vertices[next]!,
        first: triangle.lifts[k]! - hit.lift,
        last: triangle.lifts[next]! - hit.lift,
      };
      const identity: string = AutoMovieEngineSolidMeshConstraints.turnKey(
        edge.a,
        edge.b,
        edge.last - edge.first,
      );
      const previous: IInsertSolidMeshPointsBoundary | undefined = boundary.get(
        identity,
      );
      if (previous !== undefined) {
        if (constraints.has(identity))
          return refuseGeometry("mesh", "interior cavity would erase an original source constraint");
        if (
          previous.a !== edge.b ||
          previous.b !== edge.a ||
          previous.first !== edge.last ||
          previous.last !== edge.first
        )
          return refuseGeometry("mesh", "interior cavity has incompatible directed cover incidence");
        boundary.delete(identity);
      } else {
        boundary.set(identity, edge);
        pending.push(edge);
      }
    }
    return { success: true, value: null };
  }
  for (const hit of hits) {
    const added: IAutoMovieResult<null, IAutoMovieGeometryError, null> = add(hit);
    if (!added.success) return added;
  }
  for (let cursor: number = 0; cursor < pending.length; cursor++) {
    const edge: IInsertSolidMeshPointsBoundary = pending[cursor]!;
    const identity: string = AutoMovieEngineSolidMeshConstraints.turnKey(
      edge.a,
      edge.b,
      edge.last - edge.first,
    );
    if (boundary.get(identity) !== edge) continue;
    // A side the point sees bounds the cavity unless the triangle beyond it holds the point in its circumcircle; a side it does not
    // see must be crossed.
    const visible: boolean = insertSolidMeshPointsAdmitted(
      vertices,
      edge,
      point,
      period,
      indexed,
    );
    if (constraints.has(identity)) {
      if (visible) continue;
      return { success: true, value: null };
    }
    const next: number | undefined = adjacency
      .get(identity)
      ?.find((index: number): boolean => !selected.has(index));
    if (next === undefined) {
      if (visible) continue;
      return { success: true, value: null };
    }
    const triangle: IAutoMovieSolidMeshPlan.ITriangle = triangles[next]!;
    const at: number = triangle.vertices.indexOf(edge.a);
    if (at < 0)
      return refuseGeometry("mesh", "interior cavity neighbour lost its shared original endpoint");
    const lift: number = triangle.lifts[at]! - edge.first;
    if (visible) {
      const corners: Readonly<AutoMovieVector2Tuple>[] = triangle.vertices.map(
        (corner: number, k: number): Readonly<AutoMovieVector2Tuple> => [
          vertices.get(corner)![0],
          vertices.get(corner)![1] +
            (triangle.lifts[k]! - lift) * (period ?? 0),
        ],
      );
      if (
        incircleSolidChart(corners[0]!, corners[1]!, corners[2]!, point) <= 0
      )
        continue;
    }
    const added: IAutoMovieResult<null, IAutoMovieGeometryError, null> = add({
      index: next,
      lift,
    });
    if (!added.success) return added;
  }
  const retained: Set<string> = new Set();
  for (const edge of boundary.values()) {
    retained.add(`${edge.a}/${edge.first}`);
    retained.add(`${edge.b}/${edge.last}`);
  }
  for (const hit of selected.values())
    for (let k: number = 0; k < 3; k++) {
      const triangle: IAutoMovieSolidMeshPlan.ITriangle = triangles[hit.index]!;
      if (
        !retained.has(
          `${triangle.vertices[k]}/${triangle.lifts[k]! - hit.lift}`,
        )
      )
        return { success: true, value: null };
    }
  const result: IAutoMovieSolidMeshPlan.ITriangle[] = triangles.filter(
    (_: IAutoMovieSolidMeshPlan.ITriangle, index: number): boolean =>
      !selected.has(index),
  );
  for (const edge of boundary.values()) {
    const lifts: [number, number, number] = [0, edge.first, edge.last];
    result.push({ vertices: [id, edge.a, edge.b], lifts });
  }
  return { success: true, value: result };
}
