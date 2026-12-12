import type { IAutoMovieEnvironmentItem } from "@automovie/interface";
import type { AutoMovieArchetypeEnvironmentFurnishing } from "../../environments/AutoMovieArchetypeEnvironmentFurnishing";
import { BEDROOM_CHEST_GAP } from "./BEDROOM_CHEST_GAP";
import { createBedroomKit } from "./createBedroomKit";

/**
 * Furnish a bedroom: a bed with its head centred on the `-z` wall, and a
 * wardrobe and a chest on the `+z` wall facing the bed's foot.
 */
export function bedroomKitEnvironmentFurnishingArchetype(
  params: AutoMovieArchetypeEnvironmentFurnishing.IBedroomKitParams,
): IAutoMovieEnvironmentItem["use"] {
  return createBedroomKit(params, BEDROOM_CHEST_GAP);
}
