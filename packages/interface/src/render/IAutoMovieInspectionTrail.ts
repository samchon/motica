import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMoviePathFrame } from "../motion/IAutoMoviePathFrame";
import type { IAutoMovieInspectionDiagnostics } from "./IAutoMovieInspectionDiagnostics";
import type { IAutoMovieInspectionTrailObservedSupport } from "./IAutoMovieInspectionTrailObservedSupport";
import type { IAutoMovieInspectionTrailProjectedPoint } from "./IAutoMovieInspectionTrailProjectedPoint";
import type { IAutoMovieInspectionTrailUnavailableSupport } from "./IAutoMovieInspectionTrailUnavailableSupport";
import type { IAutoMovieInspectionTrailUnprojectedPoint } from "./IAutoMovieInspectionTrailUnprojectedPoint";

/**
 * One continuous segment of sampled world origins for an inspection path, as
 * AutoMovieRenderInspection.sampleTrails reads it.
 */
export interface IAutoMovieInspectionTrail {
  /** The object's inspection path. */
  path: string;

  /** The sampled film seconds, ascending. */
  times: number[];

  /** World position of the object's origin at each second, flat xyz in metres. */
  positions: number[];

  /**
   * Whether the sampled origins stay within one micrometre of the first.
   * Unsampled movement and rotation are outside this observation.
   */
  stationary: boolean;

  /** Placed motion evidence, when the subject supplies a motion trail source. */
  motion?: IAutoMovieInspectionTrail.IMotion;
}

/** Optional source evidence accompanying the same sampled positions. */
export namespace IAutoMovieInspectionTrail {
  /** The authoring and placed evidence for this segment. */
  export interface IMotion {
    /** The authored route, absent when the producer supplied no usable route. */
    readonly route?: IAuthoredRoute;

    /** The placed observations in the same order as the segment's positions. */
    readonly samples: readonly ISample[];
  }

  /** One producer-named polyline in world metres. */
  export interface IAuthoredRoute {
    /** Stable route identity within the played occurrence. */
    readonly id: string;

    /** Ordered authored positions in world metres. */
    readonly points: readonly IAutoMovieVector3[];

    /** Source-requested pace along the route, in metres per second. */
    readonly requestedSpeed: number;

    /** Source-resolved pace along the route, in metres per second. */
    readonly effectiveSpeed: number;
  }

  /** Sources and observed directions at one settled point on the trail. */
  export interface ISample {
    /** Exact film second and the played shot clock when there is one. */
    readonly time: IAutoMovieInspectionDiagnostics.ITime;

    /** Played sequence entry, null for a subject with only a film clock. */
    readonly entry: number | null;

    /** Source-owned path baseline at this sample, in world metres. */
    readonly baseline?: IAutoMoviePathFrame;

    /**
     * Producer-owned gait phase in cycles, in the half-open range [0, 1).
     *
     * @minimum 0
     * @exclusiveMaximum 1
     */
    readonly phase?: number;

    /** Unit world direction of the selected node's producer-declared forward. */
    readonly forward?: IAutoMovieVector3;

    /** Image location under this sample's own delivery camera. */
    readonly projection: IProjection;

    /** Placed support observation, when the producer addressed a support. */
    readonly support?: ISupport;
  }

  /** Projection status of a sampled world origin. */
  export type IProjection =
    | IAutoMovieInspectionTrailProjectedPoint
    | IAutoMovieInspectionTrailUnprojectedPoint;

  /** Result of observing the producer's declared support socket. */
  export type ISupport =
    | IAutoMovieInspectionTrailObservedSupport
    | IAutoMovieInspectionTrailUnavailableSupport;
}
