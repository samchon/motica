import type { IAutoMovieEnvironmentItem } from "@automovie/interface";
import type { AutoMovieArchetypeEnvironmentFurnishing } from "../../environments/AutoMovieArchetypeEnvironmentFurnishing";
import { LIVING_ROOM_TABLE_GAP } from "./LIVING_ROOM_TABLE_GAP";
import { createLivingRoomKit } from "./createLivingRoomKit";

/**
 * Furnish a living room: a sofa centred on the `-z` wall, a coffee table facing
 * it, two armchairs facing the sofa across the table and a bookcase centred on
 * the `-x` wall.
 */
export function livingRoomKitEnvironmentFurnishingArchetype(
  params: AutoMovieArchetypeEnvironmentFurnishing.ILivingRoomKitParams,
): IAutoMovieEnvironmentItem["use"] {
  return createLivingRoomKit(params, LIVING_ROOM_TABLE_GAP);
}
