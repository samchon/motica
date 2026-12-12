import type {
  IAutoMovieBeatEndFootPlant,
  IAutoMovieFootfall,
  IAutoMoviePerformedShot,
} from "@automovie/interface";

import { AutoMovieEngineText } from "../../text/AutoMovieEngineText";
import { eventTimeKey } from "../actor-performance/eventTimeKey";

/**
 * One footfall per world-space stance run that recorded a touchdown, ordered by
 * time, then id.
 *
 * The plants are the performance's own foot-contact record, on the performed
 * clip clock, which is the shot clock because performShot places every
 * performance at offset zero. A run without a touchdown opened its clip, so
 * the foot was already down and nothing struck the ground.
 */
export function performShotFootfalls(
  plants: IAutoMoviePerformedShot.IPlant[],
): IAutoMovieFootfall[] {
  const footfalls: IAutoMovieFootfall[] = [];
  for (const entry of plants)
    for (const plant of entry.plants) {
      const velocity: IAutoMovieBeatEndFootPlant["touchdown"] = plant.touchdown;
      if (velocity === undefined) continue;
      footfalls.push({
        id: `footfall:${entry.node}:${plant.foot}:${eventTimeKey(plant.start)}`,
        node: entry.node,
        foot: plant.foot,
        time: plant.start,
        point: { ...plant.position },
        velocity: { ...velocity },
      });
    }
  return footfalls.sort(
    (left: IAutoMovieFootfall, right: IAutoMovieFootfall): number =>
      left.time - right.time ||
      AutoMovieEngineText.compareCodeUnits(left.id, right.id),
  );
}
