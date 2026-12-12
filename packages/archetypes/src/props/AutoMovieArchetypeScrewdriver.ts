import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IHandToolDrawParams } from "../internal/hand-tool-geometry/IHandToolDrawParams";
import { createScrewdriverArchetype } from "../internal/hand-tool-geometry/createScrewdriverArchetype";

/** Constructs an axial screwdriver with a round handle and shank tip. */
export namespace AutoMovieArchetypeScrewdriver {
  /**
   * Build a screwdriver with its handle from Y zero and shank along `+Y`.
   *
   * The power `grip` faces `-Z` and wraps the round handle. The axial `face`
   * sits at the far end of the shank.
   *
   * @param params Optional ID, finite overall length, `blade` shank length,
   *   grip diameter and mass in their bands. The ID defaults to `tool`.
   * @param seed Numeric seed for omitted values. Omit it for 0.20955 metres
   *   overall, a 0.1016 metre shank and a 0.035 metre grip.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<
      IHandToolDrawParams,
      "id" | "length" | "gripDiameter" | "mass" | "blade"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeScrewdriver.Affordance,
    AutoMovieArchetypeScrewdriver.Dimension
  > {
    return createScrewdriverArchetype(params, seed);
  }

  /** Round power `grip` and axial `face` at the positive-Y shank tip. */
  export type Affordance = "face" | "grip";

  /**
   * Overall length, shank length as `blade` and grip diameter in metres. Mass
   * is in kilograms.
   */
  export type Dimension = "blade" | "gripDiameter" | "length" | "mass";
}
