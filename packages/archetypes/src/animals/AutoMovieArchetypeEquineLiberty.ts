import type { IAutoMovieArchetypeError, IAutoMovieResult, IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { afterEquineLibertyArchetype } from "../internal/equine-body-placement/afterEquineLibertyArchetype";
import { restedEquineLibertyArchetype } from "../internal/quadruped-placement/restedEquineLibertyArchetype";
import type { AutoMovieArchetypeEquineLibertyCue } from "./AutoMovieArchetypeEquineLibertyCue";
import type { AutoMovieArchetypeEquineStanceCue } from "./AutoMovieArchetypeEquineStanceCue";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "./AutoMovieArchetypeQuadrupedRestPlan";

/**
 * A trained horse's liberty work after it halts: the bow, kneel and sit as
 * stance rows, then optionally a lie-down and stay or a lateral "dead" hold and
 * the rise from it.
 *
 * The rows play through the stance (`AutoMovieArchetypeEquineStance`). A
 * recline plays the shared rests from the halt: the sternal rest
 * (`AutoMovieArchetypeQuadrupedRest`), or the lateral rest that rolls onto a
 * side, holds it and rolls back to rise
 * (`AutoMovieArchetypeQuadrupedLateralRest`), each placed at the halt and
 * carrying the horse's own tack through its carriers; the rest's phases are its
 * named entry, hold and exit, and its events join the ride's instants.
 */
export namespace AutoMovieArchetypeEquineLiberty {
  /**
   * Play liberty rows and an optional recline over a horse's ride after it
   * halts.
   *
   * @param animal The equid at rest, as its producer built it.
   * @param ride Its ride, halted where the work starts.
   * @param rows The bow, kneel and sit rows, or any other stance rows.
   * @param recline The lie-down or dead hold after the rows, if any.
   * @returns The ride with the work over its halt. A refusal retains the
   *   admitted ride, stance and any sternal rest that could be prepared.
   */
  export function after<Id extends string, D extends string>(
    animal: AutoMovieArchetype<Id, D>,
    ride: AutoMovieArchetypeRide.IRide<Id, D>,
    rows: readonly AutoMovieArchetypeEquineStanceCue.Cue[],
    recline?: AutoMovieArchetypeEquineLibertyCue.IRecline,
  ): IAutoMovieResult<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> {
    return afterEquineLibertyArchetype<Id, D>(animal, ride, rows, recline);
  }

  /**
   * A shared rest's parameters at a placement: the authored rest with the
   * horse's own carriers and the floor under the placement.
   *
   * @param animal The equid at rest.
   * @param placement Where it lies down.
   * @param rest The authored rest.
   * @returns The rest parameters in model space or the original animal and
   *   carriage findings.
   */
  export function rested<Id extends string, D extends string>(
    animal: AutoMovieArchetype<Id, D>,
    placement: IAutoMovieTransform,
    rest: AutoMovieArchetypeEquineLibertyCue.Rest,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedRestPlan.IParams> {
    return restedEquineLibertyArchetype<Id, D>(animal, placement, rest);
  }
}
