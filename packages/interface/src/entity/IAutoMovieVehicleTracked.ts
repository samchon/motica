import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieVehicle } from "./IAutoMovieVehicle";

/**
 * A vehicle steered by the speed difference of its two belts.
 *
 * A planned trajectory places the chassis. The left and right belts wind
 * around their paths by their respective travel along the route, and that
 * same travel turns each side's wheels. The authored grade places the chassis.
 */
export interface IAutoMovieVehicleTracked<Link extends string = string> {
  /** Selects a vehicle steered by the speed difference of its belts. */
  type: "tracked";

  /** From the root back to the belts' middle, metres, not negative. */
  rear: number;

  /**
   * Between the belts' centrelines, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  track: number;

  /** The belts, left then right. */
  belts: readonly [
    IAutoMovieVehicleTracked.IBelt<Link>,
    IAutoMovieVehicleTracked.IBelt<Link>,
  ];

  /**
   * The sprockets, idlers and road wheels the belts turn. Each has an
   * independent full-turn joint parallel to the belt axis on its side.
   */
  wheels: IAutoMovieVehicle.IWheel<Link>[];
}

/** The parts of {@link IAutoMovieVehicleTracked}. */
export namespace IAutoMovieVehicleTracked {
  /** One belt. */
  export interface IBelt<Link extends string = string> {
    /**
     * Its closed path in a lateral plane in the root's rest frame, metres,
     * running ahead on top. The last point joins the first.
     */
    path: readonly IAutoMovieVector3[];

    /**
     * Its shoes' links, evenly spaced from the path's first vertex at rest.
     * Each has a full-turn joint perpendicular to the belt plane, with two
     * prismatic parents that span the plane over the loop's full extent.
     * The three uncoupled joints belong to that shoe alone and descend from a
     * fixed part of the chassis.
     */
    shoes: readonly Link[];
  }
}
