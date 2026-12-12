import type { IAutoMovieVector3 } from "@automovie/interface";

import { DEGENERATE_RADIUS } from "./DEGENERATE_RADIUS";

/** The box's circumscribed radius, with a metric neighborhood for a point. */
export function framingRadius(halfExtent: IAutoMovieVector3): number {
  const radius: number = Math.hypot(halfExtent.x, halfExtent.y, halfExtent.z);
  return radius === 0 ? DEGENERATE_RADIUS : radius;
}
