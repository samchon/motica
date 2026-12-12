import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { afterEquineComfortArchetype } from "../internal/equine-body-placement/afterEquineComfortArchetype";
import { idleEquineComfortArchetype } from "../internal/equine-body-placement/idleEquineComfortArchetype";
import type { AutoMovieArchetypeEquineComfortCue } from "./AutoMovieArchetypeEquineComfortCue";
import { AutoMovieArchetypeEquineExpression } from "./AutoMovieArchetypeEquineExpression";

/**
 * The standing horse's rest, comfort and elimination behaviours over a halt,
 * and seeded idle cycles of them.
 *
 * Each act expands into stance rows (played through
 * `AutoMovieArchetypeEquineStance`) and expression cues
 * (`AutoMovieArchetypeEquineExpression`), both ending in the neutral halt by
 * the act's end: a standing rest rests a hind hoof on its toe; a doze lowers
 * the neck toward horizontal, droops both ears sideways and slackens the lower
 * lip; the flehmen raises the head and curls the upper lip; a yawn stretches
 * the head and opens the jaw wide; a shake rolls the neck first and the trunk
 * after it, the hooves planted; pawing, stamping and the cow-kick are their
 * stance rows; a swish swings the tail; a skin twitch is a named mark;
 * urination camps out with the tail raised and defecation lifts the tail. Each
 * act's phase split is authored. An idle cycle lays acts one after another from
 * a seed, each kind's length and every neutral gap drawn within authored bounds
 * and the rest's side alternating, so a seed always gives the same cycle and
 * every act returns to neutral before the next.
 */
export namespace AutoMovieArchetypeEquineComfort {
  /**
   * Play acts over a horse's ride after it halts.
   *
   * @param animal The equid at rest, as its producer built it.
   * @param ride Its ride, halted where the acts start.
   * @param acts The acts, not overlapping.
   * @returns The ride with the acts layered over its halt.
   * The failure reports these input findings. For an act asked for while the horse is
   *   moving, a window that is not positive, pawing with a stroke count that is
   *   not a positive whole number, overlapping acts, or anything the stance or
   *   the expression layer refuses.
   */
  export function after<Id extends string, D extends string>(
    animal: AutoMovieArchetype<Id, D>,
    ride: AutoMovieArchetypeRide.IRide<Id, D>,
    acts: readonly AutoMovieArchetypeEquineComfortCue.Act[],
  ): IAutoMovieResult<
    AutoMovieArchetypeEquineExpression.IRide<Id, D>,
    IAutoMovieArchetypeError,
    AutoMovieArchetypeRide.IRide<Id, D>
  > {
    return afterEquineComfortArchetype(animal, ride, acts);
  }

  /**
   * A seeded idle cycle of comfort acts.
   *
   * @param seed The seed; the same seed gives the same cycle.
   * @param from Film second the cycle starts, the horse halted.
   * @param to Film second by which every act has returned to neutral.
   * @returns The acts, one after another.
   */
  export function idle(
    seed: number,
    from: number,
    to: number,
  ): AutoMovieArchetypeEquineComfortCue.Act[] {
    return idleEquineComfortArchetype(seed, from, to);
  }
}
