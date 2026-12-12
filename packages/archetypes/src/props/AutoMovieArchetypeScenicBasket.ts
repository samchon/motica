import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ICreateScenicContainerParams as IcreateScenicContainerParams } from "../internal/container-geometry/ICreateScenicContainerParams";
import { SCENIC_BASKET_KINDS } from "../internal/container-geometry/SCENIC_BASKET_KINDS";
import { createScenicBasketArchetype } from "../internal/container-geometry/createScenicBasketArchetype";

/** Constructs a lidded coil basket or an open, flared fish basket. */
export namespace AutoMovieArchetypeScenicBasket {
  /**
   * Build a coil or fish basket with its lower face at model Y zero.
   *
   * The coil basket's tapered lid carries `top`. The fish basket's panels flare
   * around a clear cavity, with `inside` on the smaller floor.
   *
   * @param params Required basket kind, optional scene ID and dimensions in the
   *   selected bands. The default ID is `scenicContainer`.
   * @param seed Numeric seed for omitted values. Seedless outer sizes are 0.32
   *   by 0.32 by 0.21 metres for the coil basket and 0.51 by 0.395 by 0.455
   *   metres for the fish basket, in X/Z/Y order.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeScenicBasket.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeScenicBasket.Affordance,
    AutoMovieArchetypeScenicBasket.Dimension
  > {
    return createScenicBasketArchetype(params, seed);
  }

  /** Selects a closed `coilBasket` with a lid or an open `woodenFishBasket`. */
  export type Kind = "coilBasket" | "woodenFishBasket";

  /** Exterior X width, Z depth and Y height in metres, and mass in kilograms. */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /**
   * Supported lid `top` for a coil basket or the inner floor `inside` for a
   * fish basket.
   */
  export type Affordance = "inside" | "top";

  /**
   * Required basket kind, optional scene ID and measurements admitted by that
   * kind's bands.
   */
  export interface IParams extends Pick<
    IcreateScenicContainerParams,
    "id" | "width" | "depth" | "height" | "mass"
  > {
    /** Chooses the lidded or open shape and its supported placement site. */
    kind: Kind;
  }

  /** The two basket shapes in coil then fish order. */
  export const KINDS: readonly IParams["kind"][] = SCENIC_BASKET_KINDS;
}
