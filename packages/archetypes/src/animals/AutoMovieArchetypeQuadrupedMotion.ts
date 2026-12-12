import { prepareNodQuadrupedMotionArchetype } from "../internal/quadruped-anatomy/prepareNodQuadrupedMotionArchetype";
import { prepareSwingQuadrupedMotionArchetype } from "../internal/quadruped-anatomy/prepareSwingQuadrupedMotionArchetype";
import type { AutoMovieArchetypeQuadruped } from "./AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeQuadrupedGait } from "./AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";

/** Evaluates normalized foot swing and the stride's authored head pitch. */
export namespace AutoMovieArchetypeQuadrupedMotion {
  /**
   * Prepare a foot's normalized progress between lift-off and landing.
   *
   * @returns The reader of the elapsed share `u` of the swing, in [0, 1]:
   *   minimum-jerk forward progress and a clearance share that reaches one at
   *   mid-swing and returns to zero at landing. It throws a `RangeError` if
   *   `u` falls outside the closed interval.
   */
  export function prepareSwing(): (u: number) => ISwingResult {
    return prepareSwingQuadrupedMotionArchetype();
  }

  /**
   * Evaluates head pitch in degrees, positive nose-down, around neutral.
   *
   * Support timing peaks nose-up at lift-off. Bob timing peaks nose-up at left
   * fore landing. Lead timing peaks nose-down at the selected fore's landing.
   * Each travels within half of the gait's stated pitch range.
   *
   * @param species Gait table supplying pitch range and timing mode.
   * @param stride Gait and lead for the stride being evaluated.
   * @param duty Planted share of the stride for support timing.
   * @returns The reader of the normalized phase from the left forefoot's
   *   landing: the signed pitch at that phase.
   * The failure reports these input findings. If the species has no such gait.
   */
  export function prepareNod(
    species: AutoMovieArchetypeQuadruped.ISpecies,
    stride: AutoMovieArchetypeQuadrupedGait.IStride,
    duty: number,
  ): AutoMovieArchetype.IAdmission<(phase: number) => number> {
    const gait: AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedGait.IGait> =
      AutoMovieArchetypeQuadrupedGait.of(species, stride.gait);
    if (!gait.success) return gait;
    return { ...gait, value: prepareNodQuadrupedMotionArchetype(species, stride, duty, gait.value) };
  }

  /** The result of `swing`. */
  export interface ISwingResult {
    /** Minimum-jerk forward progress, from zero at lift-off to one. */
    along: number;

    /** Clearance share, one at mid-swing and zero at lift-off and landing. */
    rise: number;
  }
}
