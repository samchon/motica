import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshConstraints,
  IAutoMovieSolidMeshPlan,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineSolidMeshConstraints } from "../../geometry/AutoMovieEngineSolidMeshConstraints";
import type { ILegalizeSolidMeshSide } from "./ILegalizeSolidMeshSide";
import type { ILegalizeSolidMeshFlip } from "./ILegalizeSolidMeshFlip";
import { legalizeSolidMeshFlip } from "./legalizeSolidMeshFlip";
import { solidMeshTriangleEdgeKey } from "./solidMeshTriangleEdgeKey";

export function legalizeSolidMesh(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  constraints: readonly IAutoMovieSolidMeshConstraints.ISegment[],
  triangles: readonly IAutoMovieSolidMeshPlan.ITriangle[],
  period: number | undefined,
  indexed: boolean,
  occupied: ReadonlySet<string> | undefined,
  scale: number,
  local?: IAutoMovieSolidMeshPlan.LocalMetric,
): IAutoMovieResult<IAutoMovieSolidMeshPlan.ITriangle[], IAutoMovieGeometryError, null> {
  if (scale <= 0)
    return refuseGeometry("mesh", "legalization metric scale must be positive");
  if (period !== undefined && period <= 0)
    return refuseGeometry("mesh", "legalization needs a positive period");
  const result: IAutoMovieSolidMeshPlan.ITriangle[] = triangles.map(
    (
      triangle: IAutoMovieSolidMeshPlan.ITriangle,
    ): IAutoMovieSolidMeshPlan.ITriangle => ({
      vertices: [...triangle.vertices],
      lifts: [...triangle.lifts],
    }),
  );
  const fixed: Set<string> = new Set(
    constraints.map((edge: IAutoMovieSolidMeshConstraints.ISegment): string =>
      AutoMovieEngineSolidMeshConstraints.turnKey(edge.a, edge.b, edge.turn),
    ),
  );
  const pairs: Map<string, number> = new Map();
  function count(a: number, b: number, change: number): void {
    const name: string = AutoMovieEngineSolidMeshConstraints.pairKey(a, b);
    pairs.set(name, (pairs.get(name) ?? 0) + change);
  }
  // Every distinct edge identity, constraint or triangle side, counts once against its vertex pair.
  const counted: Set<string> = new Set();
  for (const segment of constraints) {
    const name: string = AutoMovieEngineSolidMeshConstraints.turnKey(
      segment.a,
      segment.b,
      segment.turn,
    );
    if (counted.has(name)) continue;
    counted.add(name);
    count(segment.a, segment.b, 1);
  }
  const sides: Map<string, ILegalizeSolidMeshSide[]> = new Map();
  function attach(triangle: number): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
    for (let corner: number = 0; corner < 3; corner++) {
      const name: string = solidMeshTriangleEdgeKey(result[triangle]!, corner);
      const owners: ILegalizeSolidMeshSide[] = sides.get(name) ?? [];
      if (owners.length === 0 && !fixed.has(name)) {
        const t: IAutoMovieSolidMeshPlan.ITriangle = result[triangle]!;
        count(t.vertices[corner]!, t.vertices[(corner + 1) % 3]!, 1);
      }
      owners.push({ triangle, corner });
      if (owners.length > 2)
        return refuseGeometry("mesh", "legalization needs manifold diagonal incidence");
      sides.set(name, owners);
    }
    return { success: true, value: null };
  }
  function detach(triangle: number): void {
    for (let corner: number = 0; corner < 3; corner++) {
      const name: string = solidMeshTriangleEdgeKey(result[triangle]!, corner);
      const owners: ILegalizeSolidMeshSide[] = (sides.get(name) ?? []).filter(
        (side: ILegalizeSolidMeshSide): boolean => side.triangle !== triangle,
      );
      if (owners.length === 0) {
        sides.delete(name);
        if (!fixed.has(name)) {
          const t: IAutoMovieSolidMeshPlan.ITriangle = result[triangle]!;
          count(t.vertices[corner]!, t.vertices[(corner + 1) % 3]!, -1);
        }
      } else sides.set(name, owners);
    }
  }
  for (let triangle: number = 0; triangle < result.length; triangle++) {
    const attached: IAutoMovieResult<null, IAutoMovieGeometryError, null> = attach(triangle);
    if (!attached.success) return attached;
  }

  const queue: string[] = [];
  const queued: Set<string> = new Set();
  function enqueue(name: string): void {
    if (fixed.has(name) || queued.has(name)) return;
    queued.add(name);
    queue.push(name);
  }
  for (let triangle: number = 0; triangle < result.length; triangle++)
    for (let corner: number = 0; corner < 3; corner++)
      enqueue(solidMeshTriangleEdgeKey(result[triangle]!, corner));
  const distinct: number = new Set(
    result.flatMap(
      (t: IAutoMovieSolidMeshPlan.ITriangle): number[] => t.vertices,
    ),
  ).size;
  const limit: number = (distinct * (distinct - 1)) / 2;
  let flips: number = 0;
  for (let cursor: number = 0; cursor < queue.length; cursor++) {
    const name: string = queue[cursor]!;
    queued.delete(name);
    const owners: ILegalizeSolidMeshSide[] | undefined = sides.get(name);
    if (owners === undefined || owners.length !== 2) continue;
    const made: ILegalizeSolidMeshFlip | null = legalizeSolidMeshFlip(
        vertices,
        result,
        owners[0]!,
        owners[1]!,
        period,
        indexed,
        scale,
        local,
      );
    if (made === null) continue;
    const apart: string = AutoMovieEngineSolidMeshConstraints.pairKey(
      made.first.vertices[1],
      made.first.vertices[2],
    );
    if (occupied?.has(apart) === true || (pairs.get(apart) ?? 0) !== 0)
      continue;
    if (++flips > limit)
      return refuseGeometry("mesh", `legalization exceeded Lawson's ${limit} flips for ${distinct} vertices; the incidence is inconsistent`);
    const first: number = owners[0]!.triangle;
    const second: number = owners[1]!.triangle;
    detach(first);
    detach(second);
    result[first] = made.first;
    result[second] = made.second;
    for (const triangle of [first, second]) {
      const attached: IAutoMovieResult<null, IAutoMovieGeometryError, null> = attach(triangle);
      if (!attached.success) return attached;
    }
    for (const triangle of [first, second])
      for (let corner: number = 0; corner < 3; corner++) {
        const side: string = solidMeshTriangleEdgeKey(
          result[triangle]!,
          corner,
        );
        if (side !== solidMeshTriangleEdgeKey(made.first, 1)) enqueue(side);
      }
  }
  return { success: true, value: result };
}
