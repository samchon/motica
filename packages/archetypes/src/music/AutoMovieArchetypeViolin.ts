import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createViolinArchetype } from "../internal/instrument-construction/createViolinArchetype";
import { type AutoMovieArchetypeInstrument } from "./AutoMovieArchetypeInstrument";

/** Public operations for Auto Movie Archetype Violin. */
export namespace AutoMovieArchetypeViolin {
  /**
   * A violin with four bowed-string contacts and a neck grasp.
   *
   * The violin lies on its back with the neck along +X and string1 on its -Z
   * edge. The bow is made separately with
   * `AutoMovieArchetypeInstrument.createViolinBow`.
   *
   * @param params The optional identifier and dimensions fixed within their
   *   recorded bands.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeViolin.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeViolin.Affordance,
    AutoMovieArchetypeViolin.Dimension
  > {
    return createViolinArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension =
    | "bodyLength"
    | "bridgeHeight"
    | "bridgeSpacing"
    | "fingerboard"
    | "lowerBout"
    | "mass"
    | "neck"
    | "neckThickness"
    | "nutSpacing"
    | "rib"
    | "scale"
    | "upperBout"
    | "waist";

  /**
   * The affordance ids. The violin lies on its back with its neck toward `+X`:
   *
   * - `neck`: the neck from the body to the nut, a bar the left hand grips in a
   *   power grip across the neck's thickness, framed at its middle with `+Y` up
   *   and `+X` toward the nut; its flat fingerboard makes the grasp repeat
   *   after half a turn.
   * - `string1` to `string4`: each string from the nut, at the neck's thickness
   *   above the top, to the bridge, at the bridge's height. Each is a bar
   *   framed at its middle with `+Y` up and `+X` along it toward the nut.
   *   `string1` is the E on the `-Z` edge, and the strings are spaced as the
   *   luthiers' table gives at the nut and the bridge.
   */
  export type Affordance = "neck" | `string${number}`;

  /** The identifier and dimension overrides for this instrument. */
  export type IParams = Pick<
    AutoMovieArchetypeInstrument.IParams,
    | "id"
    | "bodyLength"
    | "scale"
    | "neck"
    | "upperBout"
    | "waist"
    | "lowerBout"
    | "rib"
    | "neckThickness"
    | "fingerboard"
    | "nutSpacing"
    | "bridgeSpacing"
    | "bridgeHeight"
    | "mass"
  >;
}
