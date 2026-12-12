import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IHandToolDrawParams } from "../internal/hand-tool-geometry/IHandToolDrawParams";
import { createForkArchetype } from "../internal/hand-tool-geometry/createForkArchetype";

/** Constructs a steel fork with a precision grip and axial tines contact. */
export namespace AutoMovieArchetypeFork {
  /**
   * Build a steel fork with its butt at Y zero and tines toward `+Y`.
   *
   * @param params Optional scene ID and length, grip diameter or mass admitted
   *   by the fork bands. The ID defaults to `tool`.
   * @param seed Numeric seed for omitted band values. The default handle
   *   diameter is 0.0095 metres. Length is 0.19 metres and mass 0.045
   *   kilograms.
   * @returns The admitted model or independent authored input findings.tines.

   */
  export function create(
    params: Pick<
      IHandToolDrawParams,
      "id" | "length" | "gripDiameter" | "mass"
    > | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFork.Affordance,
    AutoMovieArchetypeFork.Dimension
  > {
    return createForkArchetype(params, seed);
  }

  /** Precision `grip` near the tines and axial `face` at their positive-Y tip. */
  export type Affordance = "face" | "grip";

  /** Overall Y length and handle diameter in metres. Mass is in kilograms. */
  export type Dimension = "gripDiameter" | "length" | "mass";
}
