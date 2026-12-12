import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/**
 * Describe a gun the bayonet cannot fit.
 */
export function refuseStageBayonet(gunId: string | undefined): IAutoMovieArchetypeError {
  return createArchetypeError({
    kind: "parameter",
    archetype: "stageBayonet",
    axis: "gun",
    value: gunId,
    feasible: null,
    reason:
      "a socket bayonet needs a separate generated musket with a round barrel",
    fix: "supply the admitted musket display from createLongGun",
  });
}
