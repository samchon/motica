import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { prepareEquinePackLoadArchetype } from "../internal/equine-body-placement/prepareEquinePackLoadArchetype";
import { type AutoMovieArchetypeEquine } from "./AutoMovieArchetypeEquine";

/** Operations and parameter types for loads on a pack saddle. */
export namespace AutoMovieArchetypeEquinePackLoad {
  /**
   * Two side loads hung on a pack saddle's load contacts: a box against each
   * side, its inner face on the pad's outer face at the contact frame, carried
   * with the trunk wherever the pack horse's ride takes it.
   *
   * Each `leftLoad` and `rightLoad` contact is a surface frame whose `+Y` faces
   * out of the pad, whose `+X` runs along the back and whose `width` and
   * `depth` give the pad's extent along the back and down the side. A load is a
   * box `length` along the back, `height` down the side and `thickness` out
   * from the pad, its inner face centred on the contact; both sides take the
   * same box, an authored balanced pair. A load longer than the pad along the
   * back or taller than the pad down the side does not sit on it and is
   * refused.
   *
   * @param horse A horse under a pack saddle.
   * @param load The box hung on each side, metres and kilograms.
   * @returns The two load models and their placements at a ride's sample.
   * The failure reports these input findings. For a horse without the pack saddle's
   *   load contacts, a nonpositive size or mass, or a box that overhangs its
   *   pad.
   */
  export function prepare(
    horse: AutoMovieArchetype<
      AutoMovieArchetypeEquine.Affordance,
      AutoMovieArchetypeEquine.Dimension
    >,
    load: AutoMovieArchetypeEquinePackLoad.ILoad,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeEquinePackLoad.IPrepared> {
    return prepareEquinePackLoadArchetype(horse, load);
  }

  /** The two load contacts of a pack saddle. */
  export type Side = "leftLoad" | "rightLoad";

  /** A side load's box, metres, and its mass, kilograms. */
  export interface ILoad {
    /** The box's length along the horse's back, metres. */
    length: number;
    /** The box's height down the horse's side, metres. */
    height: number;
    /** The box's thickness out from the pad, metres. */
    thickness: number;
    /** The load's mass on each side, kilograms. */
    mass: number;
  }

  /** The two loads' models and their placements at a sample. */
  export interface IPrepared {
    /**
     * Each side's box model, its inner face's centre at its origin, `+Y` out of
     * the pad.
     */
    models: Readonly<Record<Side, AutoMovieArchetype<"base", never>>>;
    /** Each side's world placement at a pack horse ride's sample. */
    at: (
      sample: AutoMovieArchetypeRide.ISample<
        AutoMovieArchetypeEquine.Affordance,
        AutoMovieArchetypeEquine.Dimension
      >,
    ) => Record<Side, IAutoMovieTransform>;
  }
}
