import type { IFurnishRoomItem } from "./IFurnishRoomItem";

/**
 * A repeated group laid on the room's grid.
 */
export interface IFurnishRoomGrid {
  /**
   * Positive integer number of repeated groups.
   *
   * @minimum 1
   * @multipleOf 1
   */
  count: number;

  /**
   * Name by which the kit exposes the count parameter.
   */
  capacity: string;

  /**
   * Role prefix for the repeated groups.
   */
  prefix: string;

  /**
   * Nonempty props of one group, positioned relative to one grid point and
   * named by local suffix.
   *
   * @minItems 1
   */
  group: readonly IFurnishRoomItem[];
}
