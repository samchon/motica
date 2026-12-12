import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ILongImplementDrawParams } from "../internal/hand-tool-geometry/ILongImplementDrawParams";
import { createShovelArchetype } from "../internal/hand-tool-geometry/createShovelArchetype";

/** Public operations for Auto Movie Archetype Shovel. */
export namespace AutoMovieArchetypeShovel {
  /**
   * Shovel resting on its blade edge with a two-hand shaft and top D grip.
   *
   * @param params The optional scene ID and any fixed free dimension in metres
   *   or kilograms.
   * @param seed The seed for the recorded recipe. Without a seed, the draw uses
   *   the original defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<
      ILongImplementDrawParams,
      "id" | "length" | "shaftDiameter" | "mass"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeShovel.Affordance,
    AutoMovieArchetypeShovel.Dimension
  > {
    return createShovelArchetype(params, seed);
  }

  /**
   * The affordance ids. The shovel stands on its blade's edge with the shaft up
   * `+Y`:
   *
   * - `face`: the blade's lower edge at the model's origin, the working face that
   *   cuts into the ground. Its `+Y` points down and its `+X` along the 0.22 m
   *   wide blade.
   * - `shaft`: the shaft from the 0.29 m blade's top to the D grip's yoke, a bar
   *   both hands hold in a two-hand grip round the `shaftDiameter`. Its frame
   *   sits on the axis at the shaft's middle, with `+X` up the shaft and `+Y`
   *   toward `-Z`; any turn about it is the same grasp.
   * - `grip`: the D grip's cross bar at the top, 0.11 m long along `X`, a handle
   *   one hand holds from above in a power grip. Its frame is unrotated on the
   *   bar's axis, so `+X` runs along the bar.
   */
  export type Affordance = "face" | "grip" | "shaft";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "length" | "mass" | "shaftDiameter";
}
