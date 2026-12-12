import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ILongImplementDrawParams } from "../internal/hand-tool-geometry/ILongImplementDrawParams";
import { createStageSlingArchetype } from "../internal/hand-tool-geometry/createStageSlingArchetype";

/** Public operations for Auto Movie Archetype Stage Sling. */
export namespace AutoMovieArchetypeStageSling {
  /**
   * Inert sling prop with its original display pouch and hand contacts.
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
      "id" | "length" | "shaftDiameter" | "pouchLength" | "pouchWidth" | "mass"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageSling.Affordance,
    AutoMovieArchetypeStageSling.Dimension
  > {
    return createStageSlingArchetype(params, seed);
  }

  /**
   * The affordance ids. The sling hangs folded from the hand at the top, both
   * cords running down to the pouch at the origin:
   *
   * - `grip`: the finger loop where the cords meet the hand, on `+X`, a handle a
   *   finger hooks through in a hook grip, 25 mm across; any turn about it is
   *   the same grasp.
   * - `release`: the release cord's knot beside the loop on `-X`, held between
   *   the thumb and the first finger in a lateral grip and let go to throw.
   * - `pouch`: the pouch's top at the origin, an unrotated socket with `+Y` up
   *   where the stone sits.
   */
  export type Affordance = "grip" | "pouch" | "release";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "launchSpeed"
    | "length"
    | "mass"
    | "pouchLength"
    | "pouchWidth"
    | "shaftDiameter";
}
