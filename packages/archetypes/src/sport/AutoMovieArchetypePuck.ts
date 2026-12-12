import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createPuckArchetype } from "../internal/ball-equipment/createPuckArchetype";
import type { AutoMovieArchetypeBall } from "./AutoMovieArchetypeBall";

/** Canonical producer and authoring contract for Puck. */
export namespace AutoMovieArchetypePuck {
  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "length" | "mass";

  /**
   * The affordance ids:
   *
   * - `grip`: the puck's centre, half its thickness above the ice, where one hand
   *   closes on it across its thickness (`length`) in a power grip. Its `+Y`
   *   points up and its `+X` along the model's `+X`.
   * - `rim`: the puck's edge on `+Z` at half its thickness, the face a stick's
   *   blade strikes. Its `+Y` points out along `+Z` and its `+X` along the
   *   model's `+X`; the contact is the puck's diameter across and its thickness
   *   deep.
   * - `top`: the centre of the flat upper face, an unrotated frame with `+Y` up.
   */
  export type Affordance = "grip" | "rim" | "top";

  /** The identifier, dimensions and choices of this shape. */
  export type IParams = Pick<
    AutoMovieArchetypeBall.IParams,
    "id" | "diameter" | "length" | "mass"
  >;

  /**
   * An ice hockey puck with a radial playing rim and upper surface.
   *
   * The puck lies flat at the origin. Its length measures thickness along +Y,
   * with the rim contact facing +Z.
   *
   * @param params The optional identifier and dimensions fixed within their
   *   recorded bands.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The puck and its local contacts, or independent findings for its
   *   recipe dimensions.
   */
  export function create(
    params: AutoMovieArchetypePuck.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePuck.Affordance,
    AutoMovieArchetypePuck.Dimension
  > {
    return createPuckArchetype(params, seed);
  }
}
