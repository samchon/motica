import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ICreateScenicContainerParams as IcreateScenicContainerParams } from "../internal/container-geometry/ICreateScenicContainerParams";
import { createCargoPodArchetype } from "../internal/container-geometry/createCargoPodArchetype";

/**
 * Constructs a faceted cargo pod with a supported cap and a lower mounting
 * socket.
 */
export namespace AutoMovieArchetypeCargoPod {
  /**
   * Build a cargo pod with a bottom centre at the model origin.
   *
   * The cap narrows toward the upward `top` footprint. The bottom `mount`
   * socket faces up at Y zero for mounting above another contact.
   *
   * @param params Optional scene ID and finite width, depth, height and mass in
   *   their bands. The default ID is `scenicContainer`.
   * @param seed Numeric seed for omitted values. Seedless outer sizes are 0.91
   *   by 0.60 by 0.56 metres in X/Z/Y order.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeCargoPod.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCargoPod.Affordance,
    AutoMovieArchetypeCargoPod.Dimension
  > {
    return createCargoPodArchetype(params, seed);
  }

  /* The authorable settings and local contact IDs of {@link AutoMovieArchetypeCargoPod}. */
  /**
   * Outer width, depth and height in metres, and estimated whole pod mass in
   * kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /** Supported upper `top` footprint and bottom-centre `mount` socket. */
  export type Affordance = "mount" | "top";

  /** Optional scene ID and measurements admitted by the cargo-pod bands. */
  export type IParams = Pick<
    IcreateScenicContainerParams,
    "id" | "width" | "depth" | "height" | "mass"
  >;
}
