import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createBaseballBatArchetype } from "../internal/stage-prop-geometry/createBaseballBatArchetype";
import type { AutoMovieArchetypeClub } from "../weapons/AutoMovieArchetypeClub";

/** Canonical producer and authoring contract for BaseballBat. */
export namespace AutoMovieArchetypeBaseballBat {
  /**
   * A wooden baseball bat with its own grip and barrel contact.
   *
   * The model stands along +Y on its knob. The strike contact faces +Z on the
   * barrel.
   *
   * @param params The identifier, measured bat profile, and any free diameters
   *   set within their bands.
   * @param seed The seed selects an unspecified profile and draws free
   *   dimensions. Without a seed, it uses the first profile and band
   *   midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeBaseballBat.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBaseballBat.Affordance,
    AutoMovieArchetypeBaseballBat.Dimension
  > {
    return createBaseballBatArchetype(params, seed);
  }
  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "handleDiameter" | "length" | "mass";

  /**
   * The affordance ids:
   *
   * - `grip`: the run of the slender handle that both hands take, one above the
   *   other, in a two-hand power grip. The run starts at the top of the knob
   *   and is 0.25 m long, or ends where the handle starts to taper when the
   *   handle is shorter. Its frame sits on the bat's axis at the run's middle,
   *   with `+X` along the bat toward the barrel and `+Y` toward `-Z`, the side
   *   the hands close from. The handle is round, so any turn about it is the
   *   same grasp.
   * - `primaryGrip`, `supportGrip`: separate single-hand halves of that run,
   *   nearest the barrel and knob respectively.
   * - `strike`: the barrel's sweet spot, 5.5 in (0.14 m) below the bat's tip on
   *   the barrel's `+Z` surface, where a swing meets the ball. Its `+Y` points
   *   out of the barrel along `+Z` and its `+X` along the model's `+X`.
   */
  export type Affordance = "grip" | "primaryGrip" | "supportGrip" | "strike";

  /**
   * The four measured maple bats, each fixing its length and mass:
   *
   * - `s154`: 35.2 in, 33.9 oz; the default.
   * - `s155`: 35.1 in, 34 oz.
   * - `t153`: 35.2 in, 34 oz.
   * - `t156`: 35.1 in, 34.5 oz.
   */
  export type Model = "s154" | "s155" | "t153" | "t156";

  /** The identifier, recorded model choice and adjustable dimensions. */
  export interface IParams extends Pick<
    AutoMovieArchetypeClub.IParams,
    "id" | "diameter" | "handleDiameter"
  > {
    /**
     * A recorded profile. Omission uses the seed or the first profile without a
     * seed.
     */
    model?: Model;
  }
}
