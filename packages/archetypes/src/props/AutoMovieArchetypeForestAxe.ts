import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ILongImplementDrawParams } from "../internal/hand-tool-geometry/ILongImplementDrawParams";
import { createForestAxeArchetype } from "../internal/hand-tool-geometry/createForestAxeArchetype";

/** Public operations for Auto Movie Archetype Forest Axe. */
export namespace AutoMovieArchetypeForestAxe {
  /**
   * Forest axe with a shaft hold and a head-face marker.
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
      "id" | "length" | "edge" | "headLength" | "headMass" | "mass"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeForestAxe.Affordance,
    AutoMovieArchetypeForestAxe.Dimension
  > {
    return createForestAxeArchetype(params, seed);
  }

  /**
   * The affordance ids. The axe stands on its head with the handle up `+Y` and
   * the blade toward `+Z`:
   *
   * - `face`: the cutting edge at the head's `+Z` end, halfway up it, the working
   *   face that strikes. Its `+Y` points out along `+Z` and its `+X` up the
   *   edge, which is the head's height (`edge`) long.
   * - `shaft`: the handle above the head, a bar both hands hold in a two-hand
   *   grip, the lead hand sliding along it. Its frame sits on the axis at the
   *   handle's middle, with `+X` up the handle and `+Y` toward `-Z`; any turn
   *   about it is the same grasp.
   */
  export type Affordance = "face" | "shaft";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "edge"
    | "headLength"
    | "headMass"
    | "length"
    | "mass";
}
