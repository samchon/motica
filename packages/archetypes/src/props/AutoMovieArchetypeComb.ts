import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IGroomingPropDrawParams } from "../internal/handheld-accessories/IGroomingPropDrawParams";
import { createCombArchetype } from "../internal/handheld-accessories/createCombArchetype";

/**
 * Constructs a pocket comb with a sideways spine grip and downward working
 * edge.
 */
export namespace AutoMovieArchetypeComb {
  /**
   * Build a pocket comb with its length along model `+Z`.
   *
   * The teeth are one block below the spine. The grip faces `+X` and the
   * teeth's `face` points down along `-Y`.
   *
   * @param params Optional scene ID and length, width, thickness or mass
   *   admitted by the bands. The ID defaults to `careItem`.
   * @param seed Numeric seed for omitted values. Omit it for 0.133 metres long,
   *   0.026 metres tall, 0.0035 metres thick and 0.015 kilograms.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<
      IGroomingPropDrawParams,
      "id" | "length" | "width" | "mass" | "thickness"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeComb.Affordance,
    AutoMovieArchetypeComb.Dimension
  > {
    return createCombArchetype(params, seed);
  }

  /** Lateral `grip` along the spine and downward `face` along the teeth. */
  export type Affordance = "face" | "grip";

  /**
   * Metre-valued length along Z, height as `width` and thickness along X. Mass
   * is in kilograms.
   */
  export type Dimension = "length" | "mass" | "thickness" | "width";
}
