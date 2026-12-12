import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieSecondaryChainCapsule } from "./IAutoMovieSecondaryChainCapsule";
import type { IAutoMovieSecondaryChainPlane } from "./IAutoMovieSecondaryChainPlane";
import type { IAutoMovieSecondaryChainSphere } from "./IAutoMovieSecondaryChainSphere";

/**
 * Data and callback contracts of a secondary-motion chain: a dangling chain,
 * such as a tail, a ponytail, an ear, a strap or an antenna, that lags,
 * overshoots and settles behind the body it hangs from, read as a pure function
 * of time.
 */
export namespace IAutoMovieSecondaryChain {
  /**
   * One segment of the chain, from the previous segment's tip (the chain's
   * `root` for the first) to its own tip.
   */
  export interface IJoint {
    /** The segment's tip at rest in the anchor's frame, metres. */
    tip: IAutoMovieVector3;

    /**
     * The segment's undamped natural frequency, hertz; positive. Higher follows
     * the anchor more tightly.
     */
    frequency: number;

    /**
     * The segment's damping ratio; nonnegative. 1 settles without overshoot,
     * below 1 overshoots and rings, 0 never settles.
     *
     * @minimum 0
     */
    damping: number;

    /**
     * Extra pull along world `-Y`, m/s², beyond what the rest carriage already
     * shows; 0 for a chain whose rest pose already hangs.
     */
    gravity: number;

    /**
     * The segment's collision radius about its tip, metres; nonnegative.
     *
     * @minimum 0
     */
    radius: number;
  }

  /** A collider the chain cannot enter. */
  export type ICollider =
    | IAutoMovieSecondaryChainSphere
    | IAutoMovieSecondaryChainCapsule
    | IAutoMovieSecondaryChainPlane;

  /** The chain to prepare, the body it hangs from and the interval it covers. */
  export interface IProps {
    /** The chain's root at rest in the anchor's frame, metres. */
    root: IAutoMovieVector3;

    /** The segments, root to tip. */
    joints: readonly IJoint[];

    /**
     * The world frame the chain hangs from at a film second, such as the bone
     * it is attached to.
     */
    anchor: (t: number) => IAutoMovieTransform;

    /**
     * The world frame whose own motion the chain ignores at a film second, its
     * centre space; unit scale. The world when absent, so every acceleration of
     * the anchor drives the chain.
     */
    centre?: (t: number) => IAutoMovieTransform;

    /**
     * The world colliders at a film second, resolved in order; none when
     * absent. The supplied anchor is the frame used to place the chain at
     * that second.
     */
    colliders?: (t: number, anchor: IAutoMovieTransform) => readonly ICollider[];

    /**
     * World air velocity in metres per second at a point and film second.
     * Supply a pure callback. Preparation reads it at each damped joint's
     * carried tip at the knots and interpolates the resulting load linearly.
     *
     * The added acceleration is air velocity times `2ζω`, where `ζ` is the
     * joint's damping ratio and `ω` its angular natural frequency. Still air
     * and an omitted callback add no acceleration.
     */
    wind?: (point: IAutoMovieVector3, t: number) => IAutoMovieVector3;

    /**
     * The first film second the chain responds from, at rest and settled under
     * its gravity alone.
     */
    start: number;

    /**
     * The last film second whose drive is read. After it, the chain responds
     * to gravity alone, as if the anchor and wind had stopped.
     */
    end: number;

    /**
     * The spacing of the knots the anchor's acceleration is read at, seconds;
     * positive. `AutoMovieEngineMotionSecondary.STEP` when absent.
     */
    step?: number;
  }

  /** One segment's displayed placement. */
  export interface ISegment {
    /** The segment's base, world metres: the previous segment's tip. */
    base: IAutoMovieVector3;

    /** Its tip, world metres. */
    tip: IAutoMovieVector3;

    /**
     * The world rotation that carries the segment from its rigid carriage on
     * the anchor to its displayed direction; applied before the segment's
     * carried world rotation.
     */
    swing: IAutoMovieQuaternion;
  }

  /** The chain's displayed placement at one film second. */
  export interface IPose {
    /** The segments, root to tip. */
    segments: ISegment[];
  }

  /** A prepared chain. */
  export interface IPrepared {
    /**
     * The chain at a film second; the same for repeated and shuffled reads and
     * for any read rate. Supply the already evaluated anchor for that second
     * when the caller has it. Otherwise the chain reads its anchor callback.
     */
    sample: (t: number, anchor?: IAutoMovieTransform) => IPose;
  }

  /** The prepared chain or every independent invalid input. */
  export type IResult = IAutoMovieResult<IPrepared, IAutoMovieConstraintError, null>;
}
