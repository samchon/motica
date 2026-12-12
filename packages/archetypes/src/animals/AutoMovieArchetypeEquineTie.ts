import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { endEquineTieArchetype } from "../internal/equine-body-placement/endEquineTieArchetype";
import { layerEquineTieArchetype } from "../internal/equine-equipment/layerEquineTieArchetype";
import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";

/**
 * An equid tied by its lead to a ring or rail and untied again: the lead's held
 * run is carried from where it hangs to the ring, wrapped round the ring's bar
 * and made fast on top of it, stays there while the equid stands tied, and is
 * unwrapped and carried back to hang from the halter.
 *
 * The held run moves on the handler's hand's path, so a handler whose hand
 * holds the lead (task `lead`) carries, wraps and unwraps it: the
 * carry is a minimum-jerk share from the lead's own hanging place, read live
 * from the equid's sample, to the top of the bar; each wrap is one turn round
 * the bar's axis at the ring's radius; untying runs the same path back, ending
 * on the live hanging place, so the line is the equid's own lead before the tie
 * and after the untie. No knot is tied finger by finger, as no knot law exists
 * to compose one from: the wraps and the hand that closes on the lead through
 * them stand for the hitch. The line is laid from the held run to the halter.
 * While tied the lead's drawn length is the tether, the distance the head may
 * go from the ring: a sample whose halter is farther from the knot than the
 * tether is refused, so a tied head stays within the tether's reach.
 */
export namespace AutoMovieArchetypeEquineTie {
  /**
   * One tying or untying: when it starts, how long the carry takes and the
   * wraps round the bar.
   */
  export interface IPhase {
    /** Film second it starts. */
    from: number;

    /**
     * Seconds carrying the lead between its hanging place and the bar,
     * positive.
     *
     * @exclusiveMinimum 0
     */
    carry: number;

    /**
     * Turns round the bar, a whole number from one.
     *
     * @minimum 1
     * @multipleOf 1
     */
    wraps: number;

    /**
     * Seconds each turn takes, positive.
     *
     * @exclusiveMinimum 0
     */
    wrap: number;
  }

  /**
   * A lead rope tied to a ring on a bar: where the ring is, how the lead wraps
   * the bar and how far it lets the horse reach.
   */
  export interface ITie {
    /** The ring's centre on its bar, world metres. */
    ring: IAutoMovieVector3;

    /** The bar's direction at the ring, horizontal, world. */
    axis: IAutoMovieVector3;

    /**
     * The radius the lead wraps the bar at, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /**
     * The longest the lead runs from the knot to the halter while tied, metres,
     * positive.
     *
     * @exclusiveMinimum 0
     */
    tether: number;

    /** The tying. */
    tie: IPhase;

    /** The untying, after the tie; tied to the end when absent. */
    untie?: IPhase;
  }

  /**
   * Tie an equid's lead to a ring and untie it.
   *
   * @param ride The equid's ride, after any layer that moves the head's
   *   contacts.
   * @param lead The lead's held-run contact.
   * @param length The lead's whole length, metres.
   * @param tie The tie.
   * @returns The ride with the lead tied or a finding for its authored phases
   *   or geometry. Each tied sample reports a halter beyond the tether.
   */
  export function layer<Id extends string, D extends string>(
    ride: AutoMovieArchetypeRide.IRide<Id, D>,
    lead: Id,
    length: number,
    tie: ITie,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<Id, D>> {
    return layerEquineTieArchetype<Id, D>(ride, lead, length, tie);
  }

  /**
   * The film second a phase ends.
   *
   * @param phase The phase.
   * @returns Its start, carry and wraps summed.
   */
  export function end(phase: IPhase): number {
    return endEquineTieArchetype(phase);
  }
}
