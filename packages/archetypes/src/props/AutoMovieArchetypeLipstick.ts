import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IGroomingPropDrawParams } from "../internal/handheld-accessories/IGroomingPropDrawParams";
import { createLipstickArchetype } from "../internal/handheld-accessories/createLipstickArchetype";

/** Constructs an exposed lipstick tip and a precision grip on its case. */
export namespace AutoMovieArchetypeLipstick {
  /**
   * Build a horizontal lipstick case with its exposed bullet facing `+Z`.
   *
   * The case starts at Z zero. The bullet extends the final 0.015 metres and
   * its tip is the axial `face`.
   *
   * @param params Optional scene ID and length, case diameter as `width` or
   *   mass admitted by the bands. The ID defaults to `careItem`.
   * @param seed Numeric seed for omitted values. Omit it for 0.074 metres long,
   *   0.021 metres in case diameter and 0.02 kilograms.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<
      IGroomingPropDrawParams,
      "id" | "length" | "width" | "mass"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLipstick.Affordance,
    AutoMovieArchetypeLipstick.Dimension
  > {
    return createLipstickArchetype(params, seed);
  }

  /**
   * Precision `grip` across the case and axial `face` at the exposed bullet
   * tip.
   */
  export type Affordance = "face" | "grip";

  /**
   * Overall length and case diameter as `width` in metres. Mass is in
   * kilograms.
   */
  export type Dimension = "length" | "mass" | "width";
}
