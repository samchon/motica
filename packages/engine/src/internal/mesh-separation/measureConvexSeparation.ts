import type {
  IAutoMovieClosestSegmentPoints,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { overflowsBinary64 } from "../binary64/overflowsBinary64";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IPreparedClosestSegment } from "../segment-geometry/IPreparedClosestSegment";
import { closestPreparedSegmentPoints } from "../segment-geometry/closestPreparedSegmentPoints";
import { prepareClosestSegment } from "../segment-geometry/prepareClosestSegment";
import { cross } from "../vectors/vector3/cross";
import { subtract } from "../vectors/vector3/subtract";
import { boundProjectionSeparation } from "./boundProjectionSeparation";
import { divideVector } from "./divideVector";
import { vertexPairs } from "./vertexPairs";

/**
 * Bound convex-hull separation in metres.
 *
 * A zero bound leaves separation unresolved. A finite target allows early return;
 * the default examines every candidate. A work charge returning false ends
 * measurement without a bound.
 */
export function measureConvexSeparation(
  a: readonly IAutoMovieVector3[],
  b: readonly IAutoMovieVector3[],
  sufficient: number = Infinity,
  spend?: (() => boolean) | (() => void),
): number | IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null {
  if (a.length < 1 || b.length < 1 || sufficient < 0)
    throw new Error(
      "Convex separation requires nonempty vertex runs and a nonnegative target.",
    );
  let best: number = 0;
  function offer(raw: IAutoMovieVector3): boolean | null {
    if (spend?.() === false) return null;
    best = Math.max(best, boundProjectionSeparation(a, b, raw));
    return best >= sufficient;
  }
  // Cross products only propose stored directions; their rounding is never a
  // bound on geometry. Scaling their operands prevents gratuitous overflow.
  // Resident queries pass their triangle as b; its one face normal is the
  // inexpensive direction most likely to prove a nearby exterior patch.
  for (const vertices of [b, a])
    for (let i: number = 0; i < vertices.length - 2; i++)
      for (let j: number = i + 1; j < vertices.length - 1; j++)
        for (let k: number = j + 1; k < vertices.length; k++) {
          if (spend?.() === false) return null;
          const u: IAutoMovieVector3 = subtract(vertices[j]!, vertices[i]!);
          const v: IAutoMovieVector3 = subtract(vertices[k]!, vertices[i]!);
          const scale: number = Math.max(
            Math.abs(u.x),
            Math.abs(u.y),
            Math.abs(u.z),
            Math.abs(v.x),
            Math.abs(v.y),
            Math.abs(v.z),
          );
          // Face differences of finite vertices can overflow binary64.
          if (overflowsBinary64(scale))
            return refuseGeometry("mesh", "Convex separation face differences overflow.", {
              path: vertices === b ? "$input.positions" : "$input.vertices",
              value: [vertices[i], vertices[j], vertices[k]],
              expected: "The differences of the face corners fit in binary64.",
              fix: "Use a smaller coordinate scale for the separation query.",
            });
          if (scale > 0) {
            const offered = offer(cross(divideVector(u, scale), divideVector(v, scale)));
            if (offered === null) return null;
            if (offered) return best;
          }
        }
  const firstDirection = offer(subtract(a[0]!, b[0]!));
  if (firstDirection === null) return null;
  if (firstDirection) return best;
  const aPairs: [number, number][] = vertexPairs(a.length);
  const bPairs: [number, number][] = vertexPairs(b.length);
  // A supplied spend callback may change what is read next. In that case
  // read both spans after charging each pair, as the unprepared query did.
  const resident: IPreparedClosestSegment[] | undefined =
    spend === undefined && sufficient === Infinity && aPairs.length > 1
      ? bPairs.map(([r, s]) => prepareClosestSegment(b[r]!, b[s]!))
      : undefined;
  for (const [p, q] of aPairs) {
    const first: IPreparedClosestSegment | undefined =
      spend === undefined && bPairs.length > 1
        ? prepareClosestSegment(a[p]!, a[q]!)
        : undefined;
    for (let j: number = 0; j < bPairs.length; ++j) {
      const [r, s] = bPairs[j]!;
      if (spend?.() === false) return null;
      const hit: IAutoMovieClosestSegmentPoints = closestPreparedSegmentPoints(
        first ?? prepareClosestSegment(a[p]!, a[q]!),
        resident?.[j] ?? prepareClosestSegment(b[r]!, b[s]!),
      );
      const offered = offer(subtract(hit.pointA, hit.pointB));
      if (offered === null) return null;
      if (offered) return best;
    }
  }
  return best;
}
