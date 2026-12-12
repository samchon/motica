import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMoviePhysicalPointBoundLocalReference } from "./IAutoMoviePhysicalPointBoundLocalReference";
import type { IAutoMoviePhysicalPointBoundShapeReference } from "./IAutoMoviePhysicalPointBoundShapeReference";

/**
 * An interval for the world-axis projection of one articulated point relative
 * to another.
 *
 * AdmitPhysicalPointBounds requires at least one interval end, ordered ends
 * when both exist, a unit axis within 1e-6, a contiguous actuator chain and an
 * existing reference carrier. It permits at most 256 bounds in a call and 1
 * through 32 updates per bound. The source/reference points are local metres;
 * minimum, maximum and tolerance are metres after projection into the explicit
 * world axis. An omitted end leaves that side unbounded. The fitter emits motor
 * intent and retains unreachable residuals.
 */
export interface IAutoMoviePhysicalPointBound {
  /**
   * Unique relationship id within the sampled target, shared with collider
   * bindings.
   */
  id: string;
  /** Contiguous proximal-to-distal actuator chain ending at source.bone. */
  chain: string[];
  /** Candidate source point in its bone's local metre frame. */
  source: IAutoMoviePhysicalPointBound.ISource;
  /**
   * Same-body references follow the candidate; external references use the
   * simultaneous actual snapshot. A shape selects its support point along axis
   * on every evaluation, including shape offsets and rotation. Select exactly
   * one of localPoint and shape.
   */
  reference: IAutoMoviePhysicalPointBound.IReference;
  /** Explicit world-space unit projection direction. */
  axis: IAutoMovieVector3;
  /** Inclusive lower projection, metres; at least one bound must be present. */
  minimum?: number;
  /** Inclusive upper projection, metres. */
  maximum?: number;
  /**
   * Positive bounded geometric updates, at most 32.
   *
   * @exclusiveMinimum 0
   */
  iterations: number;
  /**
   * Positive metre residual early-out; an unreachable interval retains its
   * measured error.
   *
   * @exclusiveMinimum 0
   */
  tolerance: number;
}

/** Reference point contracts of a physical point bound. */
export namespace IAutoMoviePhysicalPointBound {
  /**
   * A fixed local point or a collider support point on the reference carrier.
   * An omitted `type` is read from which of `localPoint` and `shape` is
   * present; the two members are exclusive.
   */
  export type IReference =
    | IAutoMoviePhysicalPointBoundLocalReference
    | IAutoMoviePhysicalPointBoundShapeReference;

  /** The carrier a reference point is read on. */
  export interface IReferenceBone {
    /** Existing body identity in the simultaneous profile registry. */
    body: string;

    /** Existing carrier in that body's profile. */
    bone: string;
  }

  /** The `source` of `IAutoMoviePhysicalPointBound`. */
  export interface ISource {
    /** Existing source segment at the end of the actuator chain. */
    bone: string;

    /** Point relative to that bone origin, metres. */
    localPoint: IAutoMovieVector3;
  }
}
