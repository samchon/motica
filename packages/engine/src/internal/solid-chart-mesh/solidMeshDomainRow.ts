import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidMeshConstraints } from "../../geometry/AutoMovieEngineSolidMeshConstraints";
import type { ISolidMeshDomainNode } from "./ISolidMeshDomainNode";

/*
 * Order one finite side; its stored point values are never normalized or
 * overwritten.
 */
export function solidMeshDomainRow(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  trim: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  stations: readonly number[],
  phases: readonly number[],
  at: (i: number, j: number) => number,
  axis: 0 | 1,
  index: number,
  period: number | undefined,
): IAutoMovieResult<IAutoMovieSolidMeshConstraints.ISegment[], IAutoMovieGeometryError, null> {
  const variable: 0 | 1 = axis === 0 ? 1 : 0;
  const fixed: number = axis === 0 ? stations[index]! : phases[index]!;
  const first: number = axis === 0 ? phases[0]! : stations[0]!;
  const last: number =
    axis === 0
      ? period === undefined
        ? phases[phases.length - 1]!
        : first + period
      : stations[stations.length - 1]!;
  const nodes: ISolidMeshDomainNode[] = [];
  for (const entry of vertices) {
    const [id, point]: [number, Readonly<AutoMovieVector2Tuple>] = entry;
    if (point[axis] !== fixed) continue;
    let value: number = point[variable];
    if (period !== undefined) {
      const lift: number = -Math.floor((value - first) / period);
      value += lift * period;
      if (value === last) value = first;
    }
    if (value < first || value > last) continue;
    nodes.push({ id, point: axis === 0 ? [fixed, value] : [value, fixed] });
  }
  const count: number = axis === 0 ? phases.length : stations.length;
  for (let k: number = 0; k < count; k++) {
    const point: Readonly<AutoMovieVector2Tuple> =
      axis === 0 ? [fixed, phases[k]!] : [stations[k]!, fixed];
    if (
      nodes.some(
        (node: ISolidMeshDomainNode): boolean =>
          node.point[0] === point[0] && node.point[1] === point[1],
      )
    )
      continue;
    const covered: IAutoMovieResult<boolean, IAutoMovieGeometryError, null> =
      AutoMovieEngineSolidMeshConstraints.contains(
        vertices,
        trim,
        point,
        period,
      );
    if (!covered.success) return covered;
    if (covered.value) continue;
    const id: number = axis === 0 ? at(index, k) : at(k, index);
    if (!vertices.has(id))
      return refuseGeometry("mesh", "domain grid callback did not publish its local point");
    nodes.push({ id, point });
  }
  nodes.sort(
    (a: ISolidMeshDomainNode, b: ISolidMeshDomainNode): number => a.point[variable] - b.point[variable],
  );
  for (let k: number = 1; k < nodes.length; k++)
    if (nodes[k - 1]!.point[variable] === nodes[k]!.point[variable]) {
      if (nodes[k - 1]!.id !== nodes[k]!.id)
        return refuseGeometry("mesh", "domain has coincident authoritative identities");
      nodes.splice(k--, 1);
    }
  const edges: IAutoMovieSolidMeshConstraints.ISegment[] = [];
  const end: number = period === undefined ? nodes.length - 1 : nodes.length;
  for (let k: number = 0; k < end; k++) {
    const a: ISolidMeshDomainNode = nodes[k]!;
    const b: ISolidMeshDomainNode = nodes[(k + 1) % nodes.length]!;
    const storedA: Readonly<AutoMovieVector2Tuple> = vertices.get(a.id)!;
    const storedB: Readonly<AutoMovieVector2Tuple> = vertices.get(b.id)!;
    const liftA: number =
      period === undefined ? 0 : Math.round((a.point[1] - storedA[1]) / period);
    const liftB: number =
      period === undefined
        ? 0
        : Math.round(
            (b.point[1] + (k + 1 === nodes.length ? period : 0) - storedB[1]) /
              period,
          );
    const turn: number = liftB - liftA;
    edges.push({ a: a.id, b: b.id, turn });
  }
  return { success: true, value: edges };
}
