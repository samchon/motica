import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { planQuadrupedRestArchetype } from "../internal/quadruped-anatomy/planQuadrupedRestArchetype";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "./AutoMovieArchetypeQuadrupedRestPlan";

/** Plans an authored standing, sternal-rest and rise cycle for a quadruped. */
export namespace AutoMovieArchetypeQuadrupedRest {
  /**
   * Plans a symmetric sternal-rest cycle with optional lifted foot transfers.
   *
   * A terminal adjusts its height for its lowest point as it rotates. A pair
   * with an authored transfer also moves to its rest footprint in its own
   * movement window. A projected pair uses its distal directions as
   * preferences. Its real links, joint limits and floor determine the fitted
   * rest footprint. The trunk determines the resting height. The
   * declared carriers keep attached parts and contacts on their bones
   * throughout the cycle. Descent reverses the authored rise geometry.
   *
   * @param animal Source rest model. Sample poses use independent records.
   * @param params Floor, clock, distal settings, phase windows and carriers.
   * @returns A finite clip with belly-contact, rise and standing event times
   *   and independently evaluated samples.
   * The failure reports these input findings. On the `folded` axis, for a fold whose
   *   resting pose misses a foot goal or the belly support, turns a joint past
   *   its anatomical range (`AutoMovieArchetypeQuadrupedSkeleton.prepareOf`)
   *   or penetrates the floor.
   * A structurally invalid source rig or an invalid raw sample may throw.
   */
  export function plan<Id extends string, Dimension extends string>(
    animal: AutoMovieArchetype<Id, Dimension>,
    params: AutoMovieArchetypeQuadrupedRestPlan.IParams,
  ): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedRestPlan.IClip<Id, Dimension>> {
    return planQuadrupedRestArchetype<Id, Dimension>(animal, params);
  }
}
