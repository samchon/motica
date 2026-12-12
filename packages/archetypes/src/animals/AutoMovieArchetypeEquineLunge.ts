import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { rideEquineLungeArchetype } from "../internal/equine-body-placement/rideEquineLungeArchetype";
import { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadrupedGait } from "./AutoMovieArchetypeQuadrupedGait";

/**
 * An equid lunged on a circle round its handler: each rein a ride round the
 * circle at its gaits, a halt, a quarter turn in on the centre to stand facing
 * the handler, and, before the next rein, a further quarter turn on the centre
 * out onto the other rein.
 *
 * Each rein publishes `rein<k>:face` where it stands facing the handler, and
 * every instant of its ride and stance prefixed `rein<k>:`. A rein's trajectory
 * starts on the circle at the equid's bearing from the centre, heading along it
 * with the centre on the rein's side: it moves off, takes each work's laps at
 * its gait and speed (the middle of the gait's admitted speeds when unstated),
 * changes speed between works over the distance its acceleration needs, and
 * brakes to a halt the same way. Its body leans into the circle by the ride's
 * own steady-turn balance (`AutoMovieArchetypeQuadruped.ride`). At the halt the
 * stance turns it on the centre toward the handler
 * (`AutoMovieArchetypeEquineStance`, a spin `about` the centre), holds it
 * facing for `face` seconds, and, between reins, turns it on to the opposite
 * heading, the centre now on its other side, where the next rein moves off. Two
 * turns on the centre carry its root to the far side of the hooves' middle, so
 * each rein starts from where the turns put it.
 *
 * A circle is refused when it is tighter than a work's gait admits: on a circle
 * of radius r at speed v the hooves `d` either side of the path's line travel
 * at v(r ∓ d)/r, and both must stay within the gait's admitted speeds
 * (`AutoMovieArchetypeQuadrupedGait.range`), so r ≥ max(d·v/(v − v_min),
 * d·v/(v_max − v)), the bound a team horse's turn is held to. Two consecutive
 * reins on the same side, which no change of rein joins, are refused.
 *
 * The equid's lead is laid out as the lunge line to the handler's line hand at
 * the centre.
 */
export namespace AutoMovieArchetypeEquineLunge {
  /** A point on the floor. */
  export interface IPoint {
    /** World X, metres. */
    x: number;

    /** World Z, metres. */
    z: number;
  }

  /**
   * Which side the centre is on: the left rein circles with the centre on the
   * equid's left, turning left.
   */
  export type Side = "left" | "right";

  /** One work on a rein: laps at a gait. */
  export interface IWork {
    /** The gait the laps are worked at. */
    gait: AutoMovieArchetypeQuadrupedGait.Gait;

    /**
     * Laps of the circle, positive, fractions allowed.
     *
     * @exclusiveMinimum 0
     */
    laps: number;

    /**
     * The speed along the circle, metres per second, within the gait's admitted
     * speeds; their middle when absent.
     */
    speed?: number;
  }

  /** One rein: its side and its works in order. */
  export interface IRein {
    /** The side the centre is on. */
    side: Side;

    /** The works, at least one. */
    work: readonly IWork[];
  }

  /** A lunge. */
  export interface IParams {
    /** The circle's centre, where the handler stands. */
    centre: IPoint;

    /** The circle's radius, the equid's root path, metres. */
    radius: number;

    /**
     * The equid's bearing from the centre where it starts, degrees, 0 along +Z,
     * positive toward +X.
     */
    bearing: number;

    /** The reins in order, alternating sides, at least one. */
    reins: readonly IRein[];

    /**
     * The rate it gathers and loses speed, metres per second squared, positive.
     *
     * @exclusiveMinimum 0
     */
    acceleration: number;

    /**
     * Seconds each quarter turn on the centre takes, positive.
     *
     * @exclusiveMinimum 0
     */
    turn: number;

    /**
     * Seconds it stands facing the handler at each halt, at least 0.
     *
     * @minimum 0
     */
    face: number;
  }

  /**
   * Plan the lunge.
   *
   * @param animal The equid at rest, as its producer built it.
   * @param params The lunge.
   * @returns The ride on the film clock from zero, including a playable
   *   prefix when later work or a stance is refused.
   */
  export function ride<Id extends string, D extends string>(
    animal: AutoMovieArchetype<
      Id,
      D | AutoMovieArchetypeQuadrupedBody.Dimension
    >,
    params: IParams,
  ): IAutoMovieResult<
    AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
    IAutoMovieArchetypeError,
    AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension> | null
  > {
    return rideEquineLungeArchetype<Id, D>(animal, params);
  }
}
