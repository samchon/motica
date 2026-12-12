import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieCollisionError } from "../errors/IAutoMovieCollisionError";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/** A continuous query over two capsules with explicitly supplied motion. */
export namespace IAutoMovieSweptCapsuleCollision {
  /**
   * One constant-radius capsule with affine endpoint motion over the admitted
   * interval.
   */
  export interface ISpan {
    /** Segment's first endpoint at interval start, world metres. */
    a0: IAutoMovieVector3;
    /** Segment's second endpoint at interval start, world metres. */
    b0: IAutoMovieVector3;
    /** Segment's first endpoint at interval end, world metres. */
    a1: IAutoMovieVector3;
    /** Segment's second endpoint at interval end, world metres. */
    b1: IAutoMovieVector3;
    /**
     * Positive world radius in metres. A degenerate segment can describe a
     * sphere.
     *
     * @exclusiveMinimum 0
     */
    radius: number;
    /** The source's authority for the supplied solid over this interval. */
    basis: "displayed" | "proxy";
  }

  /** One pair of spans read on the same uninterrupted source clock. */
  export interface IProps {
    /** First capsule or null when the source cannot certify this motion. */
    first: ISpan | null;
    /** Second capsule or null when the source cannot certify this motion. */
    second: ISpan | null;
    /** Inclusive start, layer-local seconds. */
    startSeconds: number;
    /** Inclusive end, strictly later than start, on the same clock. */
    endSeconds: number;
    /**
     * Nonnegative depth allowed throughout this interval.
     *
     * @minimum 0
     */
    maxPenetration: number;
    /** Maximum intervals whose bound and optional centre sample can be examined. */
    maxIntervals: number;
  }

  /** A bound proves that the permitted depth holds over the whole interval. */
  export interface IClear {
    /** Discriminant of the proved clearance. */
    type: "clear";
    /** Whether both capsules represent the displayed solids. */
    basis: ISpan["basis"];
    /** Intervals examined. */
    compared: number;
  }

  /** A sampled violation of the permitted depth, with its witness. */
  export interface ISampled {
    /** A proxy result means at least one capsule is a proxy solid. */
    type: "confirmed" | "proxy";
    /** Seconds of the actual sample on the input clock. */
    seconds: number;
    /** Start of the enclosing interval on the input clock. */
    startSeconds: number;
    /** End of the enclosing interval on the input clock. */
    endSeconds: number;
    /** Distance between the chosen axis points, less both radii, in metres. */
    separation: number;
    /** Radius-weighted contact witness between the axis points, in world metres. */
    point: IAutoMovieVector3;
    /** Intervals examined before finding the sample. */
    compared: number;
  }

  /** The supplied motion or search cannot establish coverage. */
  export type Deferral = IAutoMovieCollisionError["kind"];

  /** Search progress when no clearance proof or violation could be established. */
  export interface IDeferred {
    /** The query could not establish coverage. */
    type: "deferred";
    /** Why the remaining coverage could not be established. */
    reason: Deferral;
    /** Intervals examined before deferral. */
    compared: number;
  }

  /** A deterministic result for the supplied geometry and work budget. */
  export type IResult = IAutoMovieResult<IClear | ISampled, IAutoMovieCollisionError, IDeferred>;
}
