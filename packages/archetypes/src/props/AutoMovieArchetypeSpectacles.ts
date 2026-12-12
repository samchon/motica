import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IWornPropDrawParams } from "../internal/wearable-geometry/IWornPropDrawParams";
import { createSpectaclesArchetype } from "../internal/wearable-geometry/createSpectaclesArchetype";

/** Constructs spectacles with a front bridge pinch and rear nose socket. */
export namespace AutoMovieArchetypeSpectacles {
  /**
   * Build spectacles with the front at Z zero and temples extending toward
   * `-Z`.
   *
   * The `hold` faces `+Z` from the bridge. The `wear` socket faces `-Z` from
   * the back of the front at nose height.
   *
   * @param params Optional ID and frame width and height, temple depth or mass
   *   admitted by the bands. The default ID is `wearable`.
   * @param seed Numeric seed for omitted values. Omit it for a front 0.122
   *   metres across and 0.041 metres high with 0.15 metre temple depth.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<
      IWornPropDrawParams,
      "id" | "width" | "depth" | "height" | "mass"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSpectacles.Affordance,
    AutoMovieArchetypeSpectacles.Dimension
  > {
    return createSpectaclesArchetype(params, seed);
  }

  /** Forward bridge `hold` and rearward nose `wear` socket. */
  export type Affordance = "hold" | "wear";

  /** Front width and height and temple depth in metres. Mass is in kilograms. */
  export type Dimension = "depth" | "height" | "mass" | "width";
}
