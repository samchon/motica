import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ILongImplementDrawParams } from "../internal/hand-tool-geometry/ILongImplementDrawParams";
import { createMopArchetype } from "../internal/hand-tool-geometry/createMopArchetype";

/** Public operations for Auto Movie Archetype Mop. */
export namespace AutoMovieArchetypeMop {
  /**
   * Mop with a wide pad and a two-hand shaft. Fixed `upperGrip` and `lowerGrip`
   * handles on the clear shaft take the two hands of a floor stroke.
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
    AutoMovieArchetypeMop.Affordance,
    AutoMovieArchetypeMop.Dimension
  > {
    return createMopArchetype(params, seed);
  }

  /**
   * The affordance ids. The mop stands on its pad with the shaft up `+Y`:
   *
   * - `face`: the pad's underside at the model's origin, the working face that
   *   wipes the floor. Its `+Y` points down and its `+X` along the 0.3 m wide
   *   pad.
   * - `shaft`: the whole shaft above the 3 cm pad, a bar both hands hold in a
   *   two-hand grip round the `shaftDiameter`, framed at its middle with `+X`
   *   up the shaft and `+Y` toward `-Z`.
   * - `upperGrip`, `lowerGrip`: the two hands' places on the shaft for a floor
   *   stroke, at 0.73 and 0.53 of the shaft's height above the pad. Each is a
   *   handle a hand holds in a power grip, with `+X` up the shaft and `+Y`
   *   toward `-Z`.
   *
   * Any turn about the shaft is the same grasp.
   */
  export type Affordance = "face" | "shaft" | "upperGrip" | "lowerGrip";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "length" | "mass" | "shaftDiameter";
}
