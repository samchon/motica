import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createLacrosseCrosseArchetype } from "../internal/sport-implements/createLacrosseCrosseArchetype";
import { type AutoMovieArchetypeStick } from "./AutoMovieArchetypeStick";

/** Public operations for Auto Movie Archetype Lacrosse Crosse. */
export namespace AutoMovieArchetypeLacrosseCrosse {
  /**
   * A lacrosse crosse with a mesh pocket, scoop and shaft grip.
   *
   * The head lies at the bottom, its face toward +Z. The pocket rests behind
   * the head and the scoop marks its front edge.
   *
   * @param params The optional identifier and dimensions fixed within their
   *   recorded bands.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeLacrosseCrosse.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLacrosseCrosse.Affordance,
    AutoMovieArchetypeLacrosseCrosse.Dimension
  > {
    return createLacrosseCrosseArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "head" | "length" | "mass" | "width";

  /**
   * The affordance ids:
   *
   * - `blade`: the head's centre in the plane of its rim, its `+Y` out of the
   *   head's face along `+Z` and its `+X` across the head. The contact is the
   *   head's width across and its length (`head`) deep.
   * - `grip`: the whole round shaft above the head, held by both hands. Its frame
   *   sits on the shaft's axis at the shaft's middle, with `+X` up the shaft
   *   and `+Y` toward `+Z`. The hands close round the shaft's diameter
   *   (`depth`), and any turn about it is the same grasp.
   * - `pocket`: where a carried ball rests in the mesh, an unrotated frame 18 mm
   *   behind the rim and 32 mm below the head's middle. A ball of 32 mm radius
   *   whose origin is its bottom, set on this frame, has its centre at the
   *   head's middle inside the pocket.
   * - `scoop`: the rim's lowest point at the head's front edge, which scoops a
   *   ball off the ground. Its `+Y` points along `+Z` and its `+X` across the
   *   head; the contact is the head's width across and 14 mm deep.
   */
  export type Affordance = "blade" | "grip" | "pocket" | "scoop";

  /** The identifier and overrides available within this profile. */
  export type IParams = Pick<
    AutoMovieArchetypeStick.IParams,
    "id" | "length" | "head" | "width" | "depth" | "mass"
  >;
}
