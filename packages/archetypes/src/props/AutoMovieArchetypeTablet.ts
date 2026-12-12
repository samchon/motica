import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IHandheldDeviceParams } from "../internal/handheld-electronics/IHandheldDeviceParams";
import { createTabletArchetype } from "../internal/handheld-electronics/createTabletArchetype";

/**
 * Constructs an upright iPad-sized case with a front screen and full-height
 * rear grasp.
 */
export namespace AutoMovieArchetypeTablet {
  /**
   * Build the tablet resting on its bottom edge with `screen` facing model
   * `+Z`.
   *
   * Both catalogue configurations use a 179.5 by 248.6 by 7 millimetre body.
   * The rear grip is centred through the thickness and spans the full height.
   *
   * @param params Optional scene ID and model. The ID defaults to `device`.
   * @param seed Numeric seed for an omitted model. Omit it for `wifi`.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeTablet.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTablet.Affordance,
    AutoMovieArchetypeTablet.Dimension
  > {
    return createTabletArchetype(params, seed);
  }

  /* The parameters and affordance identifiers of {@link AutoMovieArchetypeTablet}. */
  /**
   * The 10th-generation iPad's configurations, both 179.5 by 248.6 by 7 mm:
   *
   * - `wifi`: the Wi-Fi model, 477 g; the default.
   * - `cellular`: the Wi-Fi + Cellular model, 481 g.
   */
  export type Model = "wifi" | "cellular";

  /**
   * Catalogue case width, height and thickness in metres, and configuration
   * mass in kilograms.
   */
  export type Dimension = "height" | "mass" | "thickness" | "width";

  /**
   * Centred full-height rear `grip` and the front `screen` covering the case
   * face.
   */
  export type Affordance = "grip" | "screen";

  /** Optional scene ID and Wi-Fi or cellular configuration. */
  export interface IParams extends Pick<IHandheldDeviceParams, "id"> {
    /** Selects the dimension and mass record. Defaults to `wifi` without a seed. */
    model?: Model;
  }
}
