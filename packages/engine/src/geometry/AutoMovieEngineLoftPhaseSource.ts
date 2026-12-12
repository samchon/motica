import type {
  IAutoMovieLoftPhaseSource,
  IAutoMovieViewConic,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import * as implementation from "../internal/loft/engineLoftPhaseSource";

/**
 * Candidate function-valued station interpolation of native polar sections.
 *
 * A natural spline is linear in its ordinate data. Applying its cardinal
 * weights to Q_i(t) = rho_i(t) [cos(t), sin(t)] therefore retains each native
 * principal section without projecting it into a finite Cartesian cubic. The
 * same weights apply to both analytic phase derivatives. Finite periodic C2
 * source functions and regular frames give a C2 regular chart; neither
 * convexity between layers, continuous original-view reproduction, nor a
 * singular pole's geometric regularity follows from this construction. This
 * candidate is deliberately disconnected from the production chain.
 */
export namespace AutoMovieEngineLoftPhaseSource {
  /** Prepare a natural-coordinate operator without fitting any phase samples. */
  export function prepare(
    coordinates: readonly number[],
    curves: readonly IAutoMovieViewConic.ICurve[],
  ): IAutoMovieResult<IAutoMovieLoftPhaseSource.ISource, IAutoMovieGeometryError, null> {
    return implementation.prepare(coordinates, curves);
  }

  /** Prepare weights at q, optionally reexpressed by [dq/ds, d2q/ds2]. */
  export function station(
    source: IAutoMovieLoftPhaseSource.ISource,
    q: number,
    change?: readonly [number, number],
  ): IAutoMovieLoftPhaseSource.IStation {
    return implementation.station(source, q, change);
  }

  /** Planar point [x,z], millimetres, at the original polar phase in radians. */
  export function point(
    at: IAutoMovieLoftPhaseSource.IStation,
    phi: number,
  ): [number, number] {
    return implementation.point(at, phi);
  }

  /** Three planar rows [x,z,x_t,z_t,x_tt,z_tt], for station orders 0,1,2. */
  export function jet(
    at: IAutoMovieLoftPhaseSource.IStation,
    phi: number,
  ): number[][] {
    return implementation.jet(at, phi);
  }
}
