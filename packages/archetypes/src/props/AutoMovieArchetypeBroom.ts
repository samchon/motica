import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ILongImplementDrawParams } from "../internal/hand-tool-geometry/ILongImplementDrawParams";
import { createBroomArchetype } from "../internal/hand-tool-geometry/createBroomArchetype";

/** Public operations for Auto Movie Archetype Broom. */
export namespace AutoMovieArchetypeBroom {
  /**
   * Broom with a low brushing head and a two-hand shaft.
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
    AutoMovieArchetypeBroom.Affordance,
    AutoMovieArchetypeBroom.Dimension
  > {
    return createBroomArchetype(params, seed);
  }

  /**
   * The affordance ids. The broom stands on its head with the shaft up `+Y`:
   *
   * - `face`: the bristles' underside at the model's origin, the working face
   *   that sweeps the floor. Its `+Y` points down, out of the bristles, and its
   *   `+X` along the 0.3 m wide head.
   * - `shaft`: the whole shaft above the 8 cm head, a bar both hands hold at
   *   places along it in a two-hand grip round the `shaftDiameter`. Its frame
   *   sits on the axis at the shaft's middle, with `+X` up the shaft and `+Y`
   *   toward `-Z`; any turn about it is the same grasp.
   */
  export type Affordance = "face" | "shaft";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "length" | "mass" | "shaftDiameter";
}
