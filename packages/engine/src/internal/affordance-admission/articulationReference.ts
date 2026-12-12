import type { IAutoMovieAffordanceArticulation } from "@automovie/interface";

import { refuseArticulationInput } from "./refuseArticulationInput";

/** Refuse an unknown, non-articulating or cyclic articulation reference. */
export function articulationReference(
  id: string,
  travel: number,
): IAutoMovieAffordanceArticulation.IInput {
  return refuseArticulationInput(
    id,
    travel,
    { id, travel },
    "reference",
    "The id must name a joint on an acyclic articulation chain",
    `"${id}" has no valid articulation chain`,
    "Name an existing articulating affordance and remove any cyclic follows references",
  );
}
