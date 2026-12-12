import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { afterEquineFallArchetype } from "../internal/equine-body-placement/afterEquineFallArchetype";
import type { AutoMovieArchetypeEquineLibertyCue } from "./AutoMovieArchetypeEquineLibertyCue";
import type { AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";

/**
 * A trained fall from a canter or gallop onto prepared ground: the horse goes
 * down on one side, slides to a stop, lies still and rises.
 *
 * At the fall's start the horse is in its stride at speed v. It decelerates
 * uniformly over the authored slide distance d, so it stops after 2d / v
 * seconds, its travel s(τ) = vτ − v²τ² / 4d along its heading. Through the
 * authored drop its every part blends, on a minimum-jerk share, from the
 * stride's pose at the fall's start to the lateral rest's lying pose
 * (`AutoMovieArchetypeQuadrupedLateralRest`) on the landing side, both carried
 * along the slide; the blended body is held on the floor by its lowest part, so
 * nothing passes under it, and once down it slides lying. From the stop it
 * plays the lateral rest on from its lying pose: the still hold, the roll back
 * to the sternum and the rise to standing; it then may walk off from where it
 * stood up, its first steps a ride from standing along its heading. The ground
 * must be declared prepared and the speed at most `FALL_SPEED` (American
 * Humane, horse guidelines for filmed media).
 */
export namespace AutoMovieArchetypeEquineFall {
  /**
   * Stage a fall over a horse's ride.
   *
   * @param animal The equid at rest, as its producer built it.
   * @param ride Its ride, moving at the fall's start.
   * @param cue The fall.
   * @returns The ride up to the fall, then the fall, the lying hold and the
   *   rise.
   * The failure reports these input findings. For unprepared ground, a fall started
   *   at a halt, outside the ride or above `FALL_SPEED`, or a drop or slide
   *   that is not positive or a drop longer than the slide's time.
   */
  export function after<Id extends string, D extends string>(
    animal: AutoMovieArchetype<
      Id,
      D | AutoMovieArchetypeQuadrupedBody.Dimension
    >,
    ride: AutoMovieArchetypeRide.IRide<
      Id,
      D | AutoMovieArchetypeQuadrupedBody.Dimension
    >,
    cue: AutoMovieArchetypeEquineLibertyCue.IFall,
  ): IAutoMovieResult<
    AutoMovieArchetypeRide.IRide<Id, D | AutoMovieArchetypeQuadrupedBody.Dimension>,
    IAutoMovieArchetypeError
  > {
    return afterEquineFallArchetype<Id, D>(animal, ride, cue);
  }
}
