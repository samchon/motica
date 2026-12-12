import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanTravelObstacle } from "./IHumanTravelObstacle";
import { humanTravelChordShare } from "./humanTravelChordShare";

/** The engine steers around an enclosing convex polygon of a planar disc. */
export function prepareHumanTravelDisc(
  subject: string,
  radius: number,
  center: (t: number) => IAutoMovieVector3,
  knots?: readonly number[],
): IHumanTravelObstacle {
  const sides: number = 16;
  const outer: number = radius / Math.cos(Math.PI / sides);
  const footprint: readonly IAutoMovieVector3[] = Array.from(
    { length: sides },
    (_value: unknown, i: number): IAutoMovieVector3 => {
      const theta: number = 2 * Math.PI * i / sides;
      return { x: outer * Math.cos(theta), y: 0, z: outer * Math.sin(theta) };
    },
  );
  return {
    subject,
    obstacle: { footprint, motion: (t) => ({ position: center(t), yaw: 0 }) },
    radius,
    center,
    ...(knots === undefined ? {} : { knots }),
    distance(point, t): number {
      const at: IAutoMovieVector3 = center(t);
      return Math.hypot(point.x - at.x, point.z - at.z) - radius;
    },
    closest(from, to, start, end): number {
      const before: IAutoMovieVector3 = center(start);
      const after: IAutoMovieVector3 = center(end);
      const a: IAutoMovieVector3 = { x: from.x - before.x, y: 0, z: from.z - before.z };
      const b: IAutoMovieVector3 = { x: to.x - after.x, y: 0, z: to.z - after.z };
      const near: IAutoMovieVector3 = AutoMovieEngineMath.prepareClosestPointOnSegmentXZ(a, b)({ x: 0, z: 0 });
      return humanTravelChordShare(a, b, near);
    },
  };
}
