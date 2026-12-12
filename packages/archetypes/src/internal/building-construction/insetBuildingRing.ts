import type { IAutoMovieArchetypeError, IAutoMovieProfilePoint, IAutoMovieResult } from "@automovie/interface";

import { offsetPlanarMiter } from "../path-clearance/offsetPlanarMiter";
import { refuseBuildingInput } from "./refuseBuildingInput";

/**
 * Intersect inward parallel edge lines at each miter, refusing a reversed
 * offset edge.
 */
export function insetBuildingRing(
  ring: readonly IAutoMovieProfilePoint[],
  distance: number,
  path: string,
): IAutoMovieResult<IAutoMovieProfilePoint[], IAutoMovieArchetypeError, null> {
  const normals: IAutoMovieProfilePoint[] = ring.map(
    (a: IAutoMovieProfilePoint, i: number): IAutoMovieProfilePoint => {
      const b: IAutoMovieProfilePoint = ring[(i + 1) % ring.length]!;
      const dx: number = b.x - a.x;
      const dy: number = b.y - a.y;
      const length: number = Math.hypot(dx, dy);
      return { x: -dy / length, y: dx / length };
    },
  );
  const inner: IAutoMovieProfilePoint[] = ring.map(
    (p: IAutoMovieProfilePoint, i: number): IAutoMovieProfilePoint => {
      return offsetPlanarMiter(
        p,
        normals[(i + ring.length - 1) % ring.length]!,
        normals[i]!,
        distance,
      );
    },
  );
  for (let i: number = 0; i < ring.length; ++i) {
    const from: IAutoMovieProfilePoint = inner[i]!;
    const to: IAutoMovieProfilePoint = inner[(i + 1) % ring.length]!;
    const normal: IAutoMovieProfilePoint = normals[i]!;
    const advance: number =
      (to.x - from.x) * normal.y - (to.y - from.y) * normal.x;
    if (advance <= 0)
      return refuseBuildingInput(
        path, distance,
        `${path} has a collapsed wall setback; widen the room or use thinner walls`,
        "Widen the room or reduce the wall thickness.",
      );
  }
  return { success: true, value: inner };
}
