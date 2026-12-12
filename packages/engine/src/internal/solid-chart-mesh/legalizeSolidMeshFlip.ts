import type {
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshPlan,
} from "@automovie/interface";

import type { ILegalizeSolidMeshFlip } from "./ILegalizeSolidMeshFlip";
import type { ILegalizeSolidMeshSide } from "./ILegalizeSolidMeshSide";
import { incircleSolidChart } from "./incircleSolidChart";
import { representedSolidChartTriangle } from "./representedSolidChartTriangle";

/*
 * The flipped pair across a shared side, or null when the side is locally
 * Delaunay or a new triangle breaks the planner's representability rules. The
 * first returned triangle is `(P, S, R)` and the second `(S, Q, R)`, so the new
 * diagonal is the first triangle's side from corner 1 to corner 2.
 */
export function legalizeSolidMeshFlip(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  triangles: readonly IAutoMovieSolidMeshPlan.ITriangle[],
  one: ILegalizeSolidMeshSide,
  two: ILegalizeSolidMeshSide,
  period: number | undefined,
  indexed: boolean,
  uniform: number,
  local: IAutoMovieSolidMeshPlan.LocalMetric | undefined,
): ILegalizeSolidMeshFlip | null {
  const t1: IAutoMovieSolidMeshPlan.ITriangle = triangles[one.triangle]!;
  const t2: IAutoMovieSolidMeshPlan.ITriangle = triangles[two.triangle]!;
  function at(
    t: IAutoMovieSolidMeshPlan.ITriangle,
    corner: number,
  ): IAutoMovieSolidMeshPlan.ICorner {
    return { vertex: t.vertices[corner % 3]!, lift: t.lifts[corner % 3]! };
  }
  const { vertex: p, lift: lp } = at(t1, one.corner);
  const { vertex: q, lift: lq } = at(t1, one.corner + 1);
  const { vertex: r, lift: lr } = at(t1, one.corner + 2);
  const { vertex: q2, lift: lq2 } = at(t2, two.corner);
  const { vertex: p2, lift: lp2 } = at(t2, two.corner + 1);
  const { vertex: s, lift: ls2 } = at(t2, two.corner + 2);
  // The second triangle must run the shared side backwards in the same cover.
  if (q2 !== q || p2 !== p) return null;
  const offset: number = lp - lp2;
  if (lq2 + offset !== lq) return null;
  const ls: number = ls2 + offset;
  const ids: number[] = [p, q, r, s];
  if (new Set(ids).size !== 4) return null;
  // One canonical cover: the least ID's occurrence at lift zero.
  const lifts: number[] = [lp, lq, lr, ls];
  const base: number = lifts[ids.indexOf(Math.min(...ids))]!;
  const points: Readonly<AutoMovieVector2Tuple>[] = ids.map(
    (id: number, k: number): Readonly<AutoMovieVector2Tuple> => {
      const stored: Readonly<AutoMovieVector2Tuple> = vertices.get(id)!;
      return [stored[0], stored[1] + (lifts[k]! - base) * (period ?? 0)];
    },
  );
  // The quadrilateral read about its own centroid under the metric there: the uniform phase scale, or the local form's shear and scale.
  const cu: number =
    (points[0]![0] + points[1]![0] + points[2]![0] + points[3]![0]) / 4;
  const cv: number =
    (points[0]![1] + points[1]![1] + points[2]![1] + points[3]![1]) / 4;
  const { shear, scale }: IAutoMovieSolidMeshPlan.IMetric =
    local === undefined
      ? { shear: 0, scale: uniform }
      : local(ids, points);
  if (scale <= 0) return null;
  const scaled: Readonly<AutoMovieVector2Tuple>[] = points.map(
    (
      point: Readonly<AutoMovieVector2Tuple>,
    ): Readonly<AutoMovieVector2Tuple> => [
      point[0] - cu + shear * (point[1] - cv),
      (point[1] - cv) * scale,
    ],
  );
  const [P, Q, R, S] = scaled;
  if (incircleSolidChart(P!, Q!, R!, S!) <= 0) return null;
  const [cp, cq, cr, cs] = points;
  if (
    !representedSolidChartTriangle([cp!, cs!, cr!], period, indexed) ||
    !representedSolidChartTriangle([cs!, cq!, cr!], period, indexed)
  )
    return null;
  return {
    first: { vertices: [p, s, r], lifts: [0, ls - lp, lr - lp] },
    second: { vertices: [s, q, r], lifts: [0, lq - ls, lr - ls] },
  };
}
