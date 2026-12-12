import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createIceHockeyStickArchetype } from "../internal/sport-implements/createIceHockeyStickArchetype";
import type { AutoMovieArchetypeStick } from "./AutoMovieArchetypeStick";

/** Canonical producer and authoring contract for IceHockeyStick. */
export namespace AutoMovieArchetypeIceHockeyStick {
  /**
   * An ice hockey stick with a blade face and a two-hand shaft grip.
   *
   * The blade extends along +X from the heel at the model origin. Its striking
   * face points +Z.
   *
   * @param params The optional identifier and dimensions fixed within their
   *   recorded bands.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeIceHockeyStick.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeIceHockeyStick.Affordance,
    AutoMovieArchetypeIceHockeyStick.Dimension
  > {
    return createIceHockeyStickArchetype(params, seed);
  }
  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "depth"
    | "head"
    | "length"
    | "mass"
    | "reach"
    | "width";

  /**
   * The affordance ids:
   *
   * - `blade`: the middle of the blade's `+Z` striking face, where the stick
   *   meets the puck. Its `+Y` points out of the face along `+Z` and its `+X`
   *   along the blade away from the heel. The contact is the blade's length
   *   (`reach`) across and its height (`head`) deep.
   * - `grip`: the whole rectangular shaft above the blade, held by both hands.
   *   Its frame sits on the shaft's axis at the shaft's middle, with `+X` up
   *   the shaft and `+Y` toward `+Z`, the face's side. The hands pinch the
   *   shaft's depth (`depth`), and its two flat faces make the grasp repeat
   *   after half a turn.
   */
  export type Affordance = "blade" | "grip";

  /** The identifier and overrides available within this profile. */
  export type IParams = Pick<
    AutoMovieArchetypeStick.IParams,
    "id" | "length" | "head" | "width" | "depth" | "reach" | "mass"
  >;
}
