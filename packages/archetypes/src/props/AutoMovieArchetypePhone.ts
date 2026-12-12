import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IHandheldDeviceParams } from "../internal/handheld-electronics/IHandheldDeviceParams";
import { createPhoneArchetype } from "../internal/handheld-electronics/createPhoneArchetype";

/**
 * Constructs an upright smartphone case with front screen and rear lens
 * contacts.
 */
export namespace AutoMovieArchetypePhone {
  /**
   * Build the phone upright on its bottom edge, facing model `+Z`.
   *
   * The front `screen` frame covers 94 percent of each case-face dimension. The
   * rear `lens` frame lies at 90 percent of the model height.
   *
   * @param params Optional scene ID and finite dimensions in the phone bands.
   *   The ID defaults to `device`.
   * @param seed Numeric seed for omitted dimensions. Omit it for band
   *   midpoints, including case height 0.14745 metres.
   * @returns The admitted model or independent authored input findings.`lens`.

   */
  export function create(
    params: AutoMovieArchetypePhone.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypePhone.Affordance,
    AutoMovieArchetypePhone.Dimension
  > {
    return createPhoneArchetype(params, seed);
  }

  /* The parameters and affordance identifiers of {@link AutoMovieArchetypePhone}. */
  /** Upright case height, width and thickness in metres and mass in kilograms. */
  export type Dimension = "height" | "mass" | "thickness" | "width";

  /** Rear `grip`, lower lateral `pinch`, centred front `screen` and rear `lens`. */
  export type Affordance = "grip" | "lens" | "pinch" | "screen";

  /**
   * Optional scene ID and fixed finite case dimensions or mass from the phone
   * bands.
   */
  export interface IParams extends Omit<
    IHandheldDeviceParams,
    "kind" | "model"
  > {
    /** Keep this field absent. The phone takes its dimensions from the bands. */
    model?: never;
  }
}
