import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IHandheldDeviceParams } from "../internal/handheld-electronics/IHandheldDeviceParams";
import { createRemoteArchetype } from "../internal/handheld-electronics/createRemoteArchetype";

/** Constructs an upright remote with two grasp frames and a front thumb contact. */
export namespace AutoMovieArchetypeRemote {
  /**
   * Build the remote upright on its bottom edge, facing model `+Z`.
   *
   * @param params Optional scene ID and finite dimensions in the remote bands.
   *   The ID defaults to `device`.
   * @param seed Numeric seed for omitted dimensions. Omit it for band
   *   midpoints, including case height 0.139 metres.
   * @returns The admitted model or independent authored input findings.of the case height. The button has no authored travel.

   */
  export function create(
    params: AutoMovieArchetypeRemote.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRemote.Affordance,
    AutoMovieArchetypeRemote.Dimension
  > {
    return createRemoteArchetype(params, seed);
  }

  /* The parameters and affordance identifiers of {@link AutoMovieArchetypeRemote}. */
  /**
   * Height, width and case thickness in metres and whole remote mass in
   * kilograms.
   */
  export type Dimension = "height" | "mass" | "thickness" | "width";

  /** Rear `grip`, lower lateral `pinch` and the front `button` frame. */
  export type Affordance = "button" | "grip" | "pinch";

  /**
   * Optional scene ID and fixed finite dimensions or mass from the
   * remote-control bands.
   */
  export interface IParams extends Omit<
    IHandheldDeviceParams,
    "kind" | "model"
  > {
    /** Keep this field absent. The remote takes its dimensions from the bands. */
    model?: never;
  }
}
