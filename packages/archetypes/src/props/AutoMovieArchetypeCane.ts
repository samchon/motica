import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createCaneArchetype } from "../internal/mobility-aid-geometry/createCaneArchetype";
import { type AutoMovieArchetypeMobilityAid } from "./AutoMovieArchetypeMobilityAid";

/** Public operations for Auto Movie Archetype Cane. */
export namespace AutoMovieArchetypeCane {
  /**
   * An offset walking cane with a handle over its shaft and a downward floor
   * tip.
   *
   * @param params The optional identifier, the admitted settings and any fixed
   *   dimensions in the inherited units.
   * @param seed Draws remaining dimensions and any model choice. Omit it for
   *   the first model and band midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeCane.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCane.Affordance,
    AutoMovieArchetypeCane.Dimension
  > {
    return createCaneArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "height" | "mass";

  /**
   * The affordance ids. The cane stands on its tip with the shaft up `+Y` and
   * its offset handle reaching toward `+Z`:
   *
   * - `grip`: the handle across the shaft's top at the cane's `height`, a handle
   *   one hand holds in a power grip round the shaft's `diameter`. Its frame
   *   sits at the handle's middle with `+Y` up and `+X` along `+Z`; any turn
   *   about it is the same grasp.
   * - `tip`: the floor tip under the model's origin, a surface whose `+Y` points
   *   down onto the floor and whose `+X` runs along `+X`.
   */
  export type Affordance = "grip" | "tip";

  /** The admitted settings and optional model ID. */
  export type IParams = Pick<
    AutoMovieArchetypeMobilityAid.IParams,
    "id" | "height" | "diameter" | "mass"
  >;
}
