import type { IBuiltRouteFloor } from "../built-route-floor/IBuiltRouteFloor";
import type { ILaterFloor } from "./ILaterFloor";

/**
 * The walkable surfaces of one space prepared as floors, in surface-id order,
 * split by whether they are available at the planned time.
 */
export interface ISpaceFloors {
  available: IBuiltRouteFloor[];

  /**
   * Future surfaces whose membership is read only to diagnose a refusal.
   */
  later: ILaterFloor[];
}
