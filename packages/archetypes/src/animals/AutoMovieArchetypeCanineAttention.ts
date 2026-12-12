import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { layerCanineAttentionArchetype } from "../internal/equine-body-placement/layerCanineAttentionArchetype";
import type { AutoMovieArchetypeEquineExpressionCue } from "./AutoMovieArchetypeEquineExpressionCue";

/**
 * A dog's cued attention over any of its rides: the neck and head turn to face
 * a scripted target and return while keeping the base ride's stride, paws and
 * trunk. A fitted collar and lead turn with the neck, carrying the lead's grasp
 * on its displayed rod.
 *
 * Each cue is a film window. The head blends in and out over its `ease` on a
 * minimum-jerk share and the neck shares the head's yaw, keeping both bars'
 * elevations. Outside every cue a sample is the base ride's own, so an authored
 * no response is the ride with no cue. Settle the dog with
 * `AutoMovieArchetypeQuadrupedRest.plan` and layer attention over that clip to
 * look while resting.
 */
export namespace AutoMovieArchetypeCanineAttention {
  /** Turn the neck and head to face a target over one window. */
  export interface IAttend {
    /** Film second the turn begins to blend in. */
    from: number;

    /** Film second the head is back at the base ride's carriage. */
    to: number;

    /** Seconds the blend in, and again the blend out, take. */
    ease: number;

    /** What the dog attends to: a fixed point or a moving one, metres. */
    target: AutoMovieArchetypeEquineExpressionCue.Target;
  }

  /**
   * Layer attention cues over a dog's ride.
   *
   * @param dog The dog as its producer built it, at rest.
   * @param ride Any ride of that dog: a gait, a rest cycle or a hold.
   * @param cues The attention windows in any order. Their windows may not
   *   overlap, and each `ease` is at most half its window.
   * @returns The layered ride, with `attendOn` and `attendOff` instants where
   *   each turn is fully held.
   * The failure reports these input findings. For an animal other than a dog, an
   *   empty or reversed window, an ease longer than half its window, or
   *   overlapping windows.
   */
  export function layer<Id extends string, D extends string>(
    dog: AutoMovieArchetype<Id, D>,
    ride: AutoMovieArchetypeRide.IRide<Id, D>,
    cues: readonly IAttend[],
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeRide.IRide<Id, D>> {
    return layerCanineAttentionArchetype(dog, ride, cues);
  }
}
