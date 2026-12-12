import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { StationeryDrawModel } from "../internal/handheld-accessories/StationeryDrawModel";
import { createClipboardArchetype } from "../internal/handheld-accessories/createClipboardArchetype";

/**
 * Constructs an Esselte clipboard proxy with a writing face and near-edge
 * pinch.
 */
export namespace AutoMovieArchetypeClipboard {
  /**
   * Build a level A4 clipboard with its near edge at model `+Z`.
   *
   * Both catalogue entries use a 232 by 349 millimetre board, 3 millimetres
   * thick. The upper writing frame uses model `-Z` as its head direction.
   *
   * @param params Optional scene ID and Esselte model. Defaults to ID
   *   `stationery`.
   * @param seed Numeric seed for an omitted model. Omit it for `56055` at 168
   *   grams.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeClipboard.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeClipboard.Affordance,
    AutoMovieArchetypeClipboard.Dimension
  > {
    return createClipboardArchetype(params, seed);
  }

  /* The contacts and dimensions of {@link AutoMovieArchetypeClipboard}. */
  /** Optional scene ID and a recorded Esselte clipboard model. */
  export interface IParams {
    /** Scene object ID, defaulting to `stationery`. */
    id?: string;
    /** Selects `56055` or `604037`. Omit it and the seed for `56055`. */
    model?: StationeryDrawModel;
  }

  /** Upward writing `face` and a precision `grip` at the `+Z` edge. */
  export type Affordance = "face" | "grip";

  /**
   * Board width in X, length in Z and thickness in Y, in metres. Model mass is
   * in kilograms.
   */
  export type Dimension = "length" | "mass" | "thickness" | "width";
}
