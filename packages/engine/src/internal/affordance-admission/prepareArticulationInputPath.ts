import type { IAutoMovieAffordanceArticulation } from "@automovie/interface";

import type { IArticulationInputLink } from "./IArticulationInputLink";
import { articulationReference } from "./articulationReference";
import { refuseArticulationInput } from "./refuseArticulationInput";

/**
 * Prepare an input's walk up its chain: check each link's range, then invert
 * a reversible coupling to its leader until the independent articulation.
 */
export function prepareArticulationInputPath(
  path: readonly IArticulationInputLink[],
  id: string,
): (value: number) => IAutoMovieAffordanceArticulation.IInput {
  return (value: number): IAutoMovieAffordanceArticulation.IInput => {
    let travel: number = value;
    for (const at of path) {
      const { minimum, maximum } = at.range;
      if (
        (minimum !== null && travel < minimum) ||
        (maximum !== null && travel > maximum)
      )
        return refuseArticulationInput(
          id,
          value,
          { id: at.id, travel },
          "range",
          `Travel must be within [${minimum ?? "-Infinity"}, ${maximum ?? "Infinity"}]`,
          `"${at.id}" cannot travel ${travel}`,
          `Adjust the authored travel so "${at.id}" stays within its admitted interval`,
        );
      if (at.leader === undefined)
        return { success: true, value: { id: at.id, travel } };
      if (at.inverse === undefined)
        return refuseArticulationInput(
          id,
          value,
          { id: at.id, travel },
          "follower",
          "An authored follower must permit inverse input",
          `"${at.id}" follows "${at.leader}", which sets its travel`,
          `Author "${at.leader}" directly or use a reversible coupling`,
          at.leader,
        );
      const leading: number | null = at.inverse(travel);
      if (leading === null)
        return refuseArticulationInput(
          id,
          value,
          { id: at.id, travel },
          "inverse",
          "Inverse input must resolve to exactly one legal leader coordinate",
          `The coupling from "${at.id}" cannot invert ${travel} to a unique legal travel of "${at.leader}"`,
          `Choose a travel with a unique inverse or drive "${at.leader}" directly`,
          at.leader,
        );
      travel = leading;
    }
    return articulationReference(id, value);
  };
}
