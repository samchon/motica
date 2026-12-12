import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createTransitBusArchetype } from "../internal/road-vehicle-geometry/createTransitBusArchetype";

/** Constructs a low-floor city bus with passenger contacts and door controls. */
export namespace AutoMovieArchetypeTransitBus {
  /**
   * Builds a rigid, two-door low-floor city bus for boarding, standing and
   * seated passenger scenes. The origin is at road height under the center of
   * the body. +Z points forward and −X faces the curb in right-hand traffic.
   * Open either door by advancing its leader to half the doorway width, in
   * metres. The threshold and aisle are level with one another. Board the front
   * door toward +X, travel along the aisle and exit the rear door toward −X.
   *
   * The New Flyer 40-foot Xcelsior supplies the nominal envelope, floor height
   * and wheelbase
   * (https://www.newflyer.com/site-content/uploads/2020/01/NF_Xcelsior_2020-web.pdf).
   * LA Metro's [boarding
   * guide](https://www.metro.net/riding/how-to-ride-metro-bus/) and [rider
   * guide](https://www.metro.net/safety-support/rider-guide/) ground the
   * passenger routes and handhold use. The grasping diameter follows
   * [§1192.29(b)](https://www.access-board.gov/ada/vehicles/subpart-b/).
   *
   * @param params The scene id.
   * @param seed Draws the aisle width in the Xcelsior seat-model range. Omit it
   *   for the nominal 0.59 m aisle.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeTransitBus.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTransitBus.Affordance,
    AutoMovieArchetypeTransitBus.Dimension
  > {
    return createTransitBusArchetype(params, seed);
  }

  /* Authorable passenger contacts and door controls in the bus frame. */
  /** Optional scene identifier for the bus. */
  export interface IParams {
    /** Unique in the scene; defaults to `transitBus`. */
    id?: string;
  }

  /** The clear span in metres between the innermost seat edges. */
  export type Dimension = "aisleWidth";

  /**
   * The affordance ids. `+Z` points forward and the curb side is `-X`; each
   * door bay has the same five ids, prefixed `front` or `rear`:
   *
   * - `frontDoor`, `rearDoor`: each bay's leading leaf, a slider whose travel,
   *   one leaf's width, opens it along `+Z`.
   * - `frontDoorFollower`, `rearDoorFollower`: each bay's other leaf, which moves
   *   along `-Z` by the same travel as its leader.
   * - `frontDoorway`, `rearDoorway`: each bay's opening in the curb-side wall, an
   *   aperture two leaves wide and the door's height tall, framed at floor
   *   level with `+Y` up and `+X` along `+Z`.
   * - `frontThreshold`, `rearThreshold`: the floor strip just inside each
   *   doorway, 0.39 m deep and two leaves long, an unrotated surface where a
   *   boarding passenger first steps.
   * - `frontGrabRail`, `rearGrabRail`: the stanchion beside each doorway in the
   *   vestibule, a vertical bar from floor to ceiling held in a power grip
   *   round its 1.375 in; any turn about it is the same grasp.
   * - `aisle`: the centre aisle's floor along the bus, an unrotated surface the
   *   `aisleWidth` across, level with the thresholds, where passengers stand
   *   and walk.
   * - `seat`: a forward-facing passenger seat on the street side (`+X`) next to
   *   the aisle, with a backrest.
   */
  export type Affordance =
    | "frontDoor"
    | "frontDoorFollower"
    | "frontDoorway"
    | "frontThreshold"
    | "frontGrabRail"
    | "rearDoor"
    | "rearDoorFollower"
    | "rearDoorway"
    | "rearThreshold"
    | "rearGrabRail"
    | "aisle"
    | "seat";
}
