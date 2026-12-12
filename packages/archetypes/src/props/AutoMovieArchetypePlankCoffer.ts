import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ICreateScenicContainerParams as IcreateScenicContainerParams } from "../internal/container-geometry/ICreateScenicContainerParams";
import { createPlankCofferArchetype } from "../internal/container-geometry/createPlankCofferArchetype";

/** Constructs a closed plank coffer with a full rectangular support on its lid. */
export namespace AutoMovieArchetypePlankCoffer {
  /**
   * Build a plank coffer with a projecting lid at the drawn overall height.
   *
   * The `top` footprint spans the whole lid across X and Z.
   *
   * @param params Optional scene ID and finite width, depth, height and mass in
   *   their bands. The default ID is `scenicContainer`.
   * @param seed Numeric seed for omitted values. Seedless outside sizes are
   *   0.76 by 0.43 by 0.43 metres in X/Z/Y order.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypePlankCoffer.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePlankCoffer.Affordance,
    AutoMovieArchetypePlankCoffer.Dimension
  > {
    return createPlankCofferArchetype(params, seed);
  }

  /**
   * Width and depth of the projecting lid, complete Y height in metres, and
   * mass in kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /** Upward `top` footprint over the coffer's full lid. */
  export type Affordance = "top";

  /**
   * Optional scene ID and finite outer measurements and mass within the
   * closed-coffer bands.
   */
  export type IParams = Pick<
    IcreateScenicContainerParams,
    "id" | "width" | "depth" | "height" | "mass"
  >;
}
