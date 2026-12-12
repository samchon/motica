import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import { TORCH_HEAD } from "../internal/practical-lighting/TORCH_HEAD";
import { TORCH_HEAD_DIAMETER } from "../internal/practical-lighting/TORCH_HEAD_DIAMETER";
import { TORCH_MODELS } from "../internal/practical-lighting/TORCH_MODELS";
import { TORCH_PRESS } from "../internal/practical-lighting/TORCH_PRESS";
import { TORCH_UNITS } from "../internal/practical-lighting/TORCH_UNITS";
import { createTorchArchetype } from "../internal/practical-lighting/createTorchArchetype";

/**
 * Constructs a handheld electric flashlight with lens and momentary switch
 * contacts.
 */
export namespace AutoMovieArchetypeTorch {
  /**
   * Build a Maglite-style flashlight standing on its tail along `+Y`.
   *
   * The barrel grip faces `-Z`, the lens follows the upward beam axis, and the
   * switch on the `+Z` side presses in by 0.002 metres.
   *
   * @param params Optional scene ID and complete Maglite model. The ID defaults
   *   to `torch`. The model supplies all measured dimensions.
   * @param seed Numeric seed for the model when omitted. Omit it for
   *   `twoCellD`, 0.254 metres long and 0.674 kilograms.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeTorch.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTorch.Affordance,
    AutoMovieArchetypeTorch.Dimension
  > {
    return createTorchArchetype(params, seed);
  }

  /** Shared head diameter for both models, 0.057 metres. */
  export const HEAD_DIAMETER: number = TORCH_HEAD_DIAMETER;

  /** Estimated axial length of the wider head, 0.04 metres. */
  export const HEAD: number = TORCH_HEAD;

  /** Authored switch travel toward the barrel, 0.002 metres. */
  export const PRESS: number = TORCH_PRESS;

  /** Barrel `grip`, axial `lens` and inward-moving side `switch`. */
  export type Affordance = "grip" | "lens" | "switch";

  /**
   * Tail-to-lens length and barrel diameter in metres. Battery-inclusive mass
   * is in kilograms.
   */
  export type Dimension = "length" | "diameter" | "mass";

  /** Units used by both recorded flashlight models. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = TORCH_UNITS;

  /**
   * Scene ID and model selection. The selected catalogue row supplies length,
   * diameter and mass together. Explicit overrides of those measurements are
   * inadmissible.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Selects a Maglite D-cell model. Omit it and the seed for `twoCellD`. */
    model?: Model;

    /** Scene object ID, defaulting to `torch`. */
    id?: string;
  }

  /** Correlated length, barrel diameter and battery-inclusive mass of one model. */
  export type Figures = Readonly<Partial<Record<Dimension, number>>>;

  /** Maglite 2-cell and 3-cell D LED models, `twoCellD` and `threeCellD`. */
  export type Model = "twoCellD" | "threeCellD";

  /**
   * Whole flashlight dimensions and masses with batteries. The models share the
   * same barrel diameter. The 2-cell model is the seedless default.
   *
   * @see https://maglite.com/pages/specifications-maglite-2-cell-d-led-flashlight
   * @see https://maglite.com/pages/specifications-maglite-3-cell-d-led-flashlight
   */
  export const MODELS: Readonly<Record<Model, Figures>> = TORCH_MODELS;
}
