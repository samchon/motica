import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ILongImplementDrawParams } from "../internal/hand-tool-geometry/ILongImplementDrawParams";
import { createStageAtlatlArchetype } from "../internal/hand-tool-geometry/createStageAtlatlArchetype";

/** Public operations for Auto Movie Archetype Stage Atlatl. */
export namespace AutoMovieArchetypeStageAtlatl {
  /**
   * Inert atlatl prop with its original display grip and end locator.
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
      "id" | "length" | "width" | "spurSetback" | "gripSetback" | "mass"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageAtlatl.Affordance,
    AutoMovieArchetypeStageAtlatl.Dimension
  > {
    return createStageAtlatlArchetype(params, seed);
  }

  /**
   * The affordance ids. The thrower lies along `+Y` from its butt at the
   * origin:
   *
   * - `grip`: the handle at the butt, the `gripSetback` from the butt, a handle
   *   one hand holds in a power grip across the 12 mm shaft, framed at its
   *   middle with `+X` up the shaft and `+Y` toward `-Z`; the grasp exists at
   *   one turn only.
   * - `spur`: the hook the `spurSetback` short of the far end, on the shaft's
   *   `+Z` face, a socket whose groove takes the dart's butt. Its `+Y` points
   *   back along the shaft toward the butt.
   */
  export type Affordance = "grip" | "spur";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "gripSetback"
    | "launchSpeed"
    | "length"
    | "mass"
    | "spurSetback"
    | "width";
}
