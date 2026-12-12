import type {
  IAutoMovieConicFieldJet,
  IAutoMovieGeometryError,
  IAutoMoviePolarSector,
  IAutoMovieResult,
  IAutoMovieViewConic,
} from "@automovie/interface";

import * as implementation from "../internal/conic/engineViewConic";

/**
 * Four rational conics with convex rational cubic G2 end approximations.
 *
 * Supports and shoulders remain exact. Only an incompatible guide curvature
 * changes a short conic end through AutoMovieEngineConicHermite. Its native
 * support vanishes with the curvature contrast, so the composed source is
 * jointly C2 for smooth input extents/shoulders on the admitted regular domain.
 * This source statement does not certify a later periodic spline or a physical
 * pole.
 */
export namespace AutoMovieEngineViewConic {
  /** Prepare exact conics and only their necessary shared-curvature supports. */
  export function create(
    extents: readonly number[],
    shoulders: readonly number[],
    curvatures: readonly number[],
  ): IAutoMovieViewConic.ICurve {
    return implementation.create(extents, shoulders, curvatures);
  }

  /**
   * The original conic/G2-end source at a periodic angle.
   *
   * @throws Error for a failed curve or a phase without an admitted ray;
   *   {@link read} is the nullable reading.
   */
  export function radius(
    curve: IAutoMovieViewConic.ICurve,
    phi: number,
  ): IAutoMoviePolarSector.Jet {
    return implementation.radius(curve, phi);
  }

  /** Read the native radial value without computing phase derivatives. */
  export function value(
    curve: IAutoMovieViewConic.ICurve,
    phi: number,
  ): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    return implementation.value(curve, phi);
  }

  /** Numeric quarter and selected-piece location for one periodic polar query. */
  export function read(
    curve: IAutoMovieViewConic.ICurve,
    phi: number,
  ): IAutoMovieViewConic.IRay | null {
    return implementation.read(curve, phi);
  }

  /** Value-only location in the identical selected quarter and source piece. */
  export function point(
    curve: IAutoMovieViewConic.ICurve,
    phi: number,
  ): Pick<IAutoMovieViewConic.IRay, "point" | "quarter"> | null {
    return implementation.point(curve, phi);
  }

  /** Project prepared algebra-valued geometry to numeric lookup data. */
  export function primal<T>(
    ops: IAutoMovieConicFieldJet.IAlgebra<T>,
    curve: IAutoMovieViewConic.ICurve<T>,
  ): IAutoMovieViewConic.ICurve {
    return implementation.primal<T>(ops, curve);
  }

  /**
   * Native conic-turn and G2-end boundary observations, which do not define an
   * interpolant. A failed curve has none, and an angle without an admitted ray
   * is omitted.
   */
  export function samples(
    curve: IAutoMovieViewConic.ICurve,
  ): IAutoMoviePolarSector.IGuide[] {
    return implementation.samples(curve);
  }
}
