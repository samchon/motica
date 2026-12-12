import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createCatArchetype } from "../internal/quadruped-anatomy/createCatArchetype";
import type { CreateCohortQuadrupedAffordance } from "../internal/quadruped-placement/CreateCohortQuadrupedAffordance";
import { type AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";

/** Public operations for Auto Movie Archetype Cat. */
export namespace AutoMovieArchetypeCat {
  /**
   * Build one bare adult domestic-cat prototype for ordinary walking shots.
   *
   * The shared body and limb geometry carry the ground contacts through the
   * quadruped ride. The rig's circular solids and two coarse pinna plates are
   * construction proxies, with mass allocated by the shared volume rule.
   *
   * @param params Optional model identity, bare mass in kilograms and timing
   *   coordinate.
   * @param seed Draws timing when it was omitted. The shape is fixed.
   * @returns The bare cat or independent findings for its mass and timing.
   */
  export function create(
    params: AutoMovieArchetypeCat.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    CreateCohortQuadrupedAffordance,
    AutoMovieArchetypeQuadrupedBody.Dimension
  > {
    return createCatArchetype(params, seed);
  }

  /** Optional independently authored instance data. */
  export interface IParams {
    /** Model id used by ordinary staging and motion APIs. */
    id?: string;

    /**
     * Positive finite bare mass in kilograms. The fixed reference supplies 4.5
     * kg when absent.
     *
     * @exclusiveMinimum 0
     */
    mass?: number;

    /**
     * Stride displacement in standard-deviation units from -1 to 1; seedless
     * defaults to zero.
     *
     * @minimum -1
     * @maximum 1
     */
    tempo?: number;
  }
}
