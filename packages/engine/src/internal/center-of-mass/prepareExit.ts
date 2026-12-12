import type { IAutoMovieVector3 } from "@automovie/interface";

import { preparePointInHull } from "../convex-hull/hullQueries";
import { prepareHullMargin } from "./prepareHullMargin";

/*
 * Prepare how far a point may move along a direction before it leaves a convex
 * hull on the floor plane.
 * Parameter hull: The hull's corners in order.
 */
export function prepareExit(
  hull: readonly IAutoMovieVector3[],
  margin: (point: IAutoMovieVector3) => number = prepareHullMargin(hull),
): (point: IAutoMovieVector3, direction: IAutoMovieVector3) => number {
  const inside: (point: IAutoMovieVector3) => boolean =
    preparePointInHull(hull);
  return (point: IAutoMovieVector3, direction: IAutoMovieVector3): number => {
    if (hull.length < 3 || !inside(point)) return margin(point);
    let best: number = Number.POSITIVE_INFINITY;
    for (let i: number = 0; i < hull.length; i++) {
      const a: IAutoMovieVector3 = hull[i]!;
      const b: IAutoMovieVector3 = hull[(i + 1) % hull.length]!;
      const ex: number = b.x - a.x;
      const ez: number = b.z - a.z;
      const denominator: number = direction.x * ez - direction.z * ex;
      if (denominator === 0) continue;
      const s: number =
      ((a.x - point.x) * ez - (a.z - point.z) * ex) / denominator;
      const t: number =
      ((a.x - point.x) * direction.z - (a.z - point.z) * direction.x) /
      denominator;
      if (s >= 0 && t >= 0 && t <= 1) best = Math.min(best, s);
    }
    return best;
  };
}
