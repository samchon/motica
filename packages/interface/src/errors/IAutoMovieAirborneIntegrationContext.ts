import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieIntegrateAirborneRotation } from "../motion/IAutoMovieIntegrateAirborneRotation";

/** Physical snapshots of one unresolved airborne integration. */
export interface IAutoMovieAirborneIntegrationContext {
  /**
   * Requested world L, x/y/z, kg m²/s.
   */
  targetMomentum: IAutoMovieVector3;

  /**
   * Relative share and absolute kg m²/s, or null when physical control was
   * disabled.
   */
  momentumBudget: NonNullable<IAutoMovieIntegrateAirborneRotation.IProps["momentumTolerance"]> | null;

  /**
   * The exact numeric absolute-plus-relative scale used by the metric, kg
   * m²/s.
   */
  momentumScale: number | null;

  /**
   * Principal moments at the unresolved interval's start, x/y/z, kg m².
   */
  startPrincipalMoments: IAutoMovieVector3 | null;

  /**
   * Principal-to-root quaternion x/y/z/w at that same start.
   */
  startPrincipalRotation: IAutoMovieQuaternion | null;

  /**
   * Relative shape momentum at that start, x/y/z, kg m²/s.
   */
  startRelativeMomentum: IAutoMovieVector3 | null;

  /**
   * A secondary start-history problem, preserving the original failure.
   */
  startHistoryError: string | null;

  /**
   * Actual first-stage RHS quaternion x/y/z/w, before any knot normalization.
   */
  startOrientation: IAutoMovieQuaternion | null;

  /**
   * Its body angular velocity x/y/z, rad/s.
   */
  startBodyRate: IAutoMovieVector3 | null;

  /**
   * Endpoint of the last rejected trial, seconds, or null before a rejection.
   */
  trialEndTime: number | null;

  /**
   * Principal moments at that endpoint, x/y/z, kg m².
   */
  endPrincipalMoments: IAutoMovieVector3 | null;

  /**
   * Principal-to-root quaternion x/y/z/w at that endpoint.
   */
  endPrincipalRotation: IAutoMovieQuaternion | null;

  /**
   * Relative shape momentum at that endpoint, x/y/z, kg m²/s.
   */
  endRelativeMomentum: IAutoMovieVector3 | null;

  /**
   * A secondary endpoint-history problem, preserving the original failure.
   */
  endHistoryError: string | null;

  /**
   * Actual final-stage RHS quaternion x/y/z/w, before knot normalization.
   */
  endOrientation: IAutoMovieQuaternion | null;

  /**
   * Its body angular velocity x/y/z, rad/s.
   */
  endBodyRate: IAutoMovieVector3 | null;

  /**
   * Actual failed physical probe time, seconds, or null without one.
   */
  failedProbeTime: number | null;

  /**
   * Principal moments at that probe, x/y/z, kg m², or null when unavailable.
   */
  principalMoments: IAutoMovieVector3 | null;

  /**
   * Principal-to-root quaternion x/y/z/w at the same probe, or null when
   * unavailable.
   */
  principalRotation: IAutoMovieQuaternion | null;

  /**
   * Relative shape momentum in root axes, x/y/z, kg m²/s, or null when
   * unavailable.
   */
  relativeMomentum: IAutoMovieVector3 | null;

  /**
   * The failed dense root-to-world quaternion x/y/z/w, or null without a
   * physical probe.
   */
  denseOrientation: IAutoMovieQuaternion | null;

  /**
   * The failed dense body angular velocity x/y/z, rad/s, or null without a
   * physical probe.
   */
  denseBodyRate: IAutoMovieVector3 | null;

  /**
   * A secondary failed-probe history problem, preserving the original
   * failure.
   */
  historyError: string | null;
}
