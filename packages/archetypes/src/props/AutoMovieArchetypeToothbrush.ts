import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IGroomingPropDrawParams } from "../internal/handheld-accessories/IGroomingPropDrawParams";
import { createToothbrushArchetype } from "../internal/handheld-accessories/createToothbrushArchetype";

/** Constructs a toothbrush with an upward bristle contact and a handle grip. */
export namespace AutoMovieArchetypeToothbrush {
  /**
   * Build a toothbrush with its butt at Z zero and bristles toward `+Z`.
   *
   * The 0.028 metre bristle head sits at the far end with its working face
   * toward `+Y`.
   *
   * @param params Optional scene ID and length, handle diameter as `width` or
   *   mass admitted by the bands. The ID defaults to `careItem`.
   * @param seed Numeric seed for omitted values. Omit it for 0.1885 metres
   *   long, 0.011 metres in handle diameter and 0.02 kilograms.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<
      IGroomingPropDrawParams,
      "id" | "length" | "width" | "mass"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeToothbrush.Affordance,
    AutoMovieArchetypeToothbrush.Dimension
  > {
    return createToothbrushArchetype(params, seed);
  }

  /** Power `grip` at the handle midpoint and upward `face` on the bristle head. */
  export type Affordance = "face" | "grip";

  /**
   * Overall length along Z and handle diameter as `width`, in metres. Mass is
   * in kilograms.
   */
  export type Dimension = "length" | "mass" | "width";
}
