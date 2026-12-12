import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector2Tuple,
  IAutoMovieSolidMeshIncidence,
  IAutoMovieSolidMeshPlan,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import type { ITriangulateSolidBoundaryCorner } from "./ITriangulateSolidBoundaryCorner";
import { triangulateSolidBoundaryEar } from "./triangulateSolidBoundaryEar";
import { triangulateSolidBoundaryIdentity } from "./triangulateSolidBoundaryIdentity";
import { triangulateSolidBoundaryLocality } from "./triangulateSolidBoundaryLocality";
import { triangulateSolidBoundaryPrecedes } from "./triangulateSolidBoundaryPrecedes";

export function triangulateSolidBoundary(
  vertices: ReadonlyMap<number, Readonly<AutoMovieVector2Tuple>>,
  walk: IAutoMovieSolidMeshIncidence.IWalk,
  period?: number,
  indexed: boolean = false,
  occupied?: ReadonlySet<string>,
): IAutoMovieResult<IAutoMovieSolidMeshPlan.ITriangle[], IAutoMovieGeometryError, null> {
  if (
    walk.winding !== 0 ||
    walk.vertices.length < 3 ||
    walk.vertices.length !== walk.lifts.length
  )
    return refuseGeometry("mesh", "kept boundary needs a zero-winding polygon with at least three occurrences");
  if (period !== undefined && period <= 0)
    return refuseGeometry("mesh", "kept boundary needs a positive period");
  const corners: ITriangulateSolidBoundaryCorner[] = [];
  for (let k: number = 0; k < walk.vertices.length; k++) {
    const id: number = walk.vertices[k]!;
    const lift: number = walk.lifts[k]!;
    const stored: Readonly<AutoMovieVector2Tuple> | undefined =
      vertices.get(id);
    if (stored === undefined || (period === undefined && lift !== 0))
      return refuseGeometry("mesh", "kept boundary has an unavailable endpoint or invalid cover occurrence");
    const point: Readonly<AutoMovieVector2Tuple> = [
      stored[0],
      stored[1] + lift * (period ?? 0),
    ];
    corners.push({ id, lift, point, original: stored });
  }
  const working: number[] = corners.map(
    (_: ITriangulateSolidBoundaryCorner, index: number): number => index,
  );
  const phaseLimit: number =
    period === undefined ? Infinity : triangulateSolidBoundaryLocality(corners);

  const triangles: IAutoMovieSolidMeshPlan.ITriangle[] = [];
  const links: Map<string, number> = new Map();
  for (let k: number = 0; k < corners.length; k++) {
    const corner: ITriangulateSolidBoundaryCorner = corners[k]!;
    const [key, turn]: [string, number] = triangulateSolidBoundaryIdentity(
      corner,
      corners[(k + 1) % corners.length]!,
    );
    const known: number | undefined = links.get(key);
    if (known !== undefined && known !== turn)
      return refuseGeometry("mesh", "kept boundary projects distinct cover edges onto the same global pair");
    links.set(key, turn);
  }
  while (working.length >= 3) {
    let at: number = -1;
    let bestArc: number = Infinity;
    let bestId: number = Infinity;
    let bestLift: number = Infinity;
    for (let index: number = 0; index < working.length; index++) {
      const b: ITriangulateSolidBoundaryCorner = corners[working[index]!]!;
      const gap: number = Math.abs(
        working[(index + working.length - 1) % working.length]! -
          working[(index + 1) % working.length]!,
      );
      const arc: number = Math.min(gap, corners.length - gap);
      if (
        (at >= 0 && !triangulateSolidBoundaryPrecedes(arc, b, bestArc, bestId, bestLift)) ||
        !triangulateSolidBoundaryEar(
          corners,
          working,
          index,
          period,
          links,
          indexed,
          phaseLimit,
          occupied,
        )
      )
        continue;
      at = index;
      bestArc = arc;
      bestId = b.id;
      bestLift = b.lift;
    }
    if (at < 0)
      return refuseGeometry("mesh", `kept boundary has no admitted native-chart ear; state ${JSON.stringify(
        {
          remaining: working.map(
            (
              index: number,
            ): {
              occurrence: number;
              id: number;
              lift: number;
              point: Readonly<AutoMovieVector2Tuple>;
            } => ({
              occurrence: index,
              id: corners[index]!.id,
              lift: corners[index]!.lift,
              point: corners[index]!.point,
            }),
          ),
          links: [...links],
          period,
        },
      )}`);
    const a: ITriangulateSolidBoundaryCorner =
      corners[working[(at + working.length - 1) % working.length]!]!;
    const b: ITriangulateSolidBoundaryCorner = corners[working[at]!]!;
    const c: ITriangulateSolidBoundaryCorner = corners[working[(at + 1) % working.length]!]!;
    const lifts: [number, number, number] = [
      0,
      b.lift - a.lift,
      c.lift - a.lift,
    ];
    triangles.push({ vertices: [a.id, b.id, c.id], lifts });
    for (const edge of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const [key, turn]: [string, number] = triangulateSolidBoundaryIdentity(
        edge[0]!,
        edge[1]!,
      );
      links.set(key, turn);
    }
    working.splice(at, 1);
    if (working.length < 3) break;
  }
  return { success: true, value: triangles };
}
