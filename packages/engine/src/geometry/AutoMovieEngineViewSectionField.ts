import type {
  IAutoMovieViewConic,
  IAutoMovieViewSectionField,
} from "@automovie/interface";

import * as implementation from "../internal/conic/engineViewSectionField";

/**
 * One original section field's regular station and polar partials.
 *
 * Inputs must be the actual scalar jets at the same physical station in mm.
 * Effective shoulders already include their owner's departures and cap law.
 * This owner neither interpolates principal sections nor solves a girth. Finite
 * arithmetic is checked; a positive ray denominator is not a general
 * forward-error certificate. Physical poles and world/frame jets are separate.
 */
export namespace AutoMovieEngineViewSectionField {
  /**
   * Prepare finite extent and effective shoulder jets at one regular station.
   * Each quarter supplies [value, first, second] in physical millimetre
   * station. Invalid inputs retain their field and quarter diagnostics.
   */
  export function prepare(
    extents: readonly IAutoMovieViewSectionField.IStationJet[],
    shoulders: readonly IAutoMovieViewSectionField.IStationJet[],
  ): IAutoMovieViewSectionField.IPreparation {
    return implementation.prepare(extents, shoulders);
  }

  /** Read one polar ray and its regular-station radial 2-jet. */
  export function read(
    prepared: IAutoMovieViewSectionField.IPrepared,
    phi: number,
  ): IAutoMovieViewSectionField.IRead {
    return implementation.read(prepared, phi);
  }

  /**
   * Read source2 from the caller's one numeric descriptor of this same
   * preparation.
   *
   * The caller must obtain ray from prepared.geometry, without another
   * geometry, phase rewrap or reflection. This keeps its primal point/direction
   * available to Cartesian consumers without repeating the numeric inverse.
   */
  export function readRay(
    prepared: IAutoMovieViewSectionField.IPrepared,
    ray: IAutoMovieViewConic.IRay,
  ): IAutoMovieViewSectionField.IRead {
    return implementation.readRay(prepared, ray);
  }
}
