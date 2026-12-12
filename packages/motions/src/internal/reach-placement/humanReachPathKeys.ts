import type { IAutoMovieRigidTransform } from "@automovie/interface";

import { prepareHumanPathKeys } from "../prepared-tracks/prepareHumanPathKeys";

/**
 * Key the path between its authored rests, including the places it passes
 * inside each span. A closed path can have the same goal at both ends.
 */
export function humanReachPathKeys(
  path: (t: number) => IAutoMovieRigidTransform,
  stops: readonly number[],
): ReturnType<typeof prepareHumanPathKeys> {
  return prepareHumanPathKeys(path, stops);
}
