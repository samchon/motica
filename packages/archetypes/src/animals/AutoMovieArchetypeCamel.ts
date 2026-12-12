import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { CAMEL_CONSTRUCTION } from "../internal/quadruped-anatomy/CAMEL_CONSTRUCTION";
import type { CamelCohortsName } from "../internal/quadruped-anatomy/CamelCohortsName";
import { createCamel } from "../internal/quadruped-anatomy/createCamel";
import type { CreateCohortQuadrupedAffordance } from "../internal/quadruped-placement/CreateCohortQuadrupedAffordance";
import type { ICreateCohortQuadrupedParams as IcreateCohortQuadrupedParams } from "../internal/quadruped-placement/ICreateCohortQuadrupedParams";
import { type AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadrupedEquipment } from "./AutoMovieArchetypeQuadrupedEquipment";

/** Public operations for Auto Movie Archetype Camel. */
export namespace AutoMovieArchetypeCamel {
  /**
   * A coarse single-hump dromedary reference with an explicitly authored pack
   * or lead.
   *
   * @param params Positive authored whole-model kilograms, optional fixed
   *   reference, timing coordinate and equipment.
   * @param seed Without a fixed cohort, selects one whole Maur1-Maur5 mean;
   *   seedless construction retains the pooled mean.
   * @returns The camel or independent findings for its cohort, mass, timing and equipment.
   */
  export function create(
    params: AutoMovieArchetypeCamel.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    CreateCohortQuadrupedAffordance,
    AutoMovieArchetypeQuadrupedBody.Dimension
  > {
    return createCamel(params, seed);
  }

  /**
   * Explicit pooled gallery reference and authored complete mass; neither class
   * nor overall source supplied weight.
   */
  export const REFERENCE: Readonly<Required<Pick<IParams, "mass" | "cohort">>> =
    {
      mass: 450,
      cohort: "mauritanian-adult-female",
    };

  /**
   * The source gives no body weight, so complete model kilograms remain
   * required.
   */
  export interface IParams extends IcreateCohortQuadrupedParams {
    /** Required authored complete kilograms; no reference row supplies mass. */
    mass: number;

    /**
     * Fix one whole source vector; seeded omission draws five groups and
     * equipment must fit the whole unfixed palette.
     */
    cohort?: CamelCohortsName;

    /** Authored side pack; its fit is checked against the body. */
    equipment?: Pick<AutoMovieArchetypeQuadrupedEquipment.IParams, "pack">;
  }

  /**
   * Named normalized hump estimates: radius/withers and distance behind trunk
   * midpoint/trunk length.
   */
  export const CONSTRUCTION: Readonly<IConstruction> = CAMEL_CONSTRUCTION;

  /** The hump's estimated size and place, the shape of `CONSTRUCTION`. */
  export interface IConstruction {
    /** The hump's radius over the height at the withers, a ratio. */
    humpRadius: number;

    /**
     * How far the hump sits behind the trunk's midpoint, over the trunk's
     * length, a ratio.
     */
    humpBehind: number;
  }
}
