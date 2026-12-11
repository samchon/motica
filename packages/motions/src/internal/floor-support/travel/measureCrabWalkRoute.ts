import type { IAutoMovieVector3 } from "@automovie/interface";

import type { ICrabWalkRoute } from "./ICrabWalkRoute";
import { countCrabWalkCycles } from "./countCrabWalkCycles";

/** Measure the horizontal route before laying out its contact times. */
export function measureCrabWalkRoute(
  to: IAutoMovieVector3,
  stature: number,
): ICrabWalkRoute {
  const distance: number = Math.hypot(to.x, to.z);
  return { distance, cycles: countCrabWalkCycles(distance, stature) };
}
