import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ISmokingPropDrawParams } from "../internal/handheld-accessories/ISmokingPropDrawParams";
import { createCigaretteArchetype } from "../internal/handheld-accessories/createCigaretteArchetype";

/** Public operations for Auto Movie Archetype Cigarette. */
export namespace AutoMovieArchetypeCigarette {
  /**
   * Inert cigarette proxy with a pinch, filter contact and lit-end locator.
   *
   * @param params The optional scene ID and any fixed free dimension in metres
   *   or kilograms.
   * @param seed The seed for the recorded recipe. Without a seed, the draw uses
   *   the original defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<
      ISmokingPropDrawParams,
      "id" | "length" | "diameter" | "filter" | "mass"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCigarette.Affordance,
    AutoMovieArchetypeCigarette.Dimension
  > {
    return createCigaretteArchetype(params, seed);
  }

  /**
   * The affordance ids. The cigarette lies on its side along `+Z`, from the
   * filter's end at `Z = 0` to the lit end at its `length`:
   *
   * - `grip`: the pinch 1 cm beyond the filter, where the fingers hold the
   *   cigarette in a precision grip round its `diameter`. Its frame sits on the
   *   axis with `+Y` up and `+X` along `+Z`; any turn about it is the same
   *   grasp.
   * - `mouth`: the filter's end, a socket the lips take, its `+Y` pointing out
   *   along `-Z`.
   * - `flame`: the lit end, a socket whose `+Y` points out along `+Z`, where a
   *   flame lights it and the ember glows.
   */
  export type Affordance = "flame" | "grip" | "mouth";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "diameter" | "filter" | "length" | "mass";
}
