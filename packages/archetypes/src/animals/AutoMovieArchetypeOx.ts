import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { OX_CONSTRUCTION } from "../internal/quadruped-anatomy/OX_CONSTRUCTION";
import { createOxArchetype } from "../internal/quadruped-anatomy/createOxArchetype";
import type { CreateCohortQuadrupedAffordance } from "../internal/quadruped-placement/CreateCohortQuadrupedAffordance";
import type { ICreateCohortQuadrupedParams as IcreateCohortQuadrupedParams } from "../internal/quadruped-placement/ICreateCohortQuadrupedParams";
import { type AutoMovieArchetypeQuadrupedBody } from "./AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadrupedEquipment } from "./AutoMovieArchetypeQuadrupedEquipment";

/** Public operations for Auto Movie Archetype Ox. */
export namespace AutoMovieArchetypeOx {
  /**
   * A coarse Kathani working-ox reference with horns and authored equipment,
   * declaring the roper's targets: `head` at the poll, `horns` between the
   * horns' bases and `hind` between the hocks.
   *
   * @param params Authored whole-model kilograms, optional lead and yoke/pack
   *   dimensions.
   * @param seed Independent construction seed and declared timing-spread
   *   coordinate.
   * @returns The ox or independent findings for its complete mass, timing and equipment.
   */
  export function create(
    params: AutoMovieArchetypeOx.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    CreateCohortQuadrupedAffordance,
    AutoMovieArchetypeQuadrupedBody.Dimension
  > {
    return createOxArchetype(params, seed);
  }

  /**
   * Authored gallery/test mass only, not a measured Kathani weight or a
   * constructor default.
   */
  export const REFERENCE: Readonly<Pick<IParams, "mass">> = { mass: 300 };

  /**
   * Positive total mass is authored; no live weight was read for the source
   * cohort.
   */
  export interface IParams extends IcreateCohortQuadrupedParams {
    /** Required authored complete kilograms; no working-ox mass was measured. */
    mass: number;

    /** Yoke or pack, each with its explicitly authored physical dimensions. */
    equipment?: AutoMovieArchetypeQuadrupedEquipment.IParams;
  }

  /**
   * Radius/length ratios of coarse identifying rods; not anatomical
   * measurements.
   */
  export const CONSTRUCTION: Readonly<IConstruction> = OX_CONSTRUCTION;

  /**
   * The coarse horn and ear rods' proportions, the shape of `CONSTRUCTION`; not
   * anatomical measurements.
   */
  export interface IConstruction {
    /** Each horn rod's radius over its length, a ratio. */
    hornRadius: number;

    /** Each ear rod's radius over its length, a ratio. */
    earRadius: number;
  }
}
