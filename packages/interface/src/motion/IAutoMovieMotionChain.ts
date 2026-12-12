import type { IAutoMovieJointLimitRotation } from "../entity/IAutoMovieJointLimitRotation";
import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieJointAxes } from "../skeleton/IAutoMovieJointAxes";
import type { IAutoMovieMotionChainCcd } from "./IAutoMovieMotionChainCcd";
import type { IAutoMovieMotionChainFabrik } from "./IAutoMovieMotionChainFabrik";
import type { IAutoMovieMotionChainTwoBone } from "./IAutoMovieMotionChainTwoBone";

/**
 * Inputs and results of solving an articulated chain of any rig, root to tip,
 * against a goal (`AutoMovieEngineMotionChain`): aiming an axis fixed in the
 * tip at a world point (`IAim`), or bringing a point fixed in the tip onto a
 * world point (`IReach`).
 *
 * A link's world frame is its parent's frame composed with the link's rest
 * placement and then its articulation, the local rotation the solve returns. A
 * link's origin therefore does not move with its own articulation; it turns
 * everything after it about that origin.
 *
 * Use an aim when a direction must point somewhere: eyes, a head and spine at a
 * sound, a lamp, a jib, a held muzzle. Use a reach when a point must arrive
 * somewhere: a foot on a step, a forehead on a partner's, a hook on a load.
 */
export namespace IAutoMovieMotionChain {
  /** One link of a chain, shared by the aim and the reach. */
  export interface ILink {
    /** The link's id, for the caller's refusals. */
    link: string;

    /** The link's rest placement in its parent link's frame, metres. */
    rest: IAutoMovieRigidTransform;

    /**
     * The link's clinical axes, which a clinical limit is read on and whose
     * twist axis a cone or swing-twist limit turns about; the default joint
     * axes when absent.
     */
    axes?: IAutoMovieJointAxes;

    /**
     * The rotations the link's articulation may take. A one-value range
     * (`IAutoMovieJointLimitRange`) is not accepted, since it names no axis;
     * state a hinge as a clinical limit with flexion only.
     */
    limit: IAutoMovieJointLimitRotation;
  }

  /** What a chain aim reads. */
  export interface IAim {
    /** The links, root to tip; at least one. */
    chain: readonly ILink[];

    /**
     * Each link's articulation as the posture so far holds it, root to tip, one
     * per link: the cold start every solve begins from, so the same inputs give
     * the same result.
     */
    base: readonly IAutoMovieQuaternion[];

    /** The world frame of the root link's parent, metres. */
    parent: IAutoMovieRigidTransform;

    /**
     * The aimed axis, a unit vector in the tip link's frame, or in `offset`'s
     * frame when one is given.
     */
    axis: IAutoMovieVector3;

    /**
     * A frame fixed in the tip (a held prop, a muzzle) whose origin and axes
     * the aim reads instead of the tip's own; the tip's frame when absent.
     */
    offset?: IAutoMovieRigidTransform;

    /** The point aimed at, world metres, away from the aimed axis's origin. */
    target: IAutoMovieVector3;

    /**
     * The world unit axis the turn is made about when the aimed axis points
     * straight away from the target, so the turn's side is declared, never an
     * arbitrary perpendicular. It must not lie along the aimed axis.
     */
    up: IAutoMovieVector3;

    /**
     * Each link's fraction of the remaining angular correction, 0 to 1, root
     * to tip. Give one per link for one pass. Zero holds the given
     * articulation. When omitted, the shares follow each link's swing reach.
     */
    weights?: readonly number[];

    /**
     * The pass budget and angular stopping tolerance in degrees when weights
     * are absent. Defaults to `AutoMovieEngineMotionChain.AIM_READ`. A budget
     * above one fits a key with repeated reach-weighted passes.
     */
    solver?: ISolver;
  }

  /** A fixed pass budget, never a wall-clock one. */
  export interface ISolver {
    /**
     * The most passes; at least 1.
     *
     * @minimum 1
     * @multipleOf 1
     */
    iterations: number;

    /**
     * The residual below which the passes stop: degrees for an aim, metres for
     * a reach.
     */
    tolerance: number;
  }

  /** What a chain aim gives. */
  export interface IAimResult {
    /** Each link's articulation, root to tip, within its limit. */
    rotations: IAutoMovieQuaternion[];

    /**
     * Degrees between the aimed axis and the direction from its origin to the
     * target after the last pass: 0 when the target is aimed at, more when the
     * limits stop the chain short.
     */
    residual: number;
  }

  /** What a chain reach reads. */
  export interface IReach {
    /** The links, root to tip; at least one, exactly two for `twoBone`. */
    chain: readonly ILink[];

    /**
     * Each link's articulation as the posture so far holds it, root to tip, one
     * per link: the cold start every solve begins from.
     */
    base: readonly IAutoMovieQuaternion[];

    /** The world frame of the root link's parent, metres. */
    parent: IAutoMovieRigidTransform;

    /**
     * The point brought to the target, in the tip link's frame, metres: a sole,
     * a forehead, a crown, a chin, a hook.
     */
    point: IAutoMovieVector3;

    /** The point reached for, world metres. */
    target: IAutoMovieVector3;

    /**
     * The tip link's world attitude, when the goal holds one as well (a sole
     * flat on a step, a palm facing a wall). The point comes first: the
     * attitude is kept only when the point is still reached with it, and the
     * result reports how far the tip ends from it. The links before the tip
     * must bring the tip's origin to `target` less `rotation` applied to
     * `point`, so on a two-link chain the attitude holds only where the first
     * link alone can put that origin; a limb whose end segment carries the
     * attitude (a foot, a hand) chains that segment as its own link and is
     * solved by `fabrik` or `ccd`.
     */
    rotation?: IAutoMovieQuaternion;

    /**
     * A world point on the side the chain bends toward (a knee's or an elbow's
     * pole), off the line from the root joint to the target. For `twoBone` the
     * bend lies in the plane through the root joint, the target and this point;
     * when absent it keeps the side the posture so far bends to, which a
     * straight chain cannot name. For `fabrik` the first pass starts the
     * interior joints on this side, so a chain lying straight along the line to
     * a nearer target bends toward it. `ccd` does not read it.
     *
     * `twoBone` throws a `RangeError` when it cannot name its bend plane: a
     * pole on the line from the root joint to the target (fix: move the pole
     * off that line), or no pole with the chain straight along that line (fix:
     * give a pole). It also throws for a chain of other than two links (fix:
     * use `fabrik` or `ccd`) and for a link of no length (fix: give each link
     * a segment, the second ending at `point`).
     */
    pole?: IAutoMovieVector3;

    /** How the chain is solved. */
    solver: IMethod;
  }

  /**
   * A reach's solver: the two-link closed form, or a fixed-budget iterative
   * method for a longer chain.
   */
  export type IMethod =
    | IAutoMovieMotionChainTwoBone
    | IAutoMovieMotionChainFabrik
    | IAutoMovieMotionChainCcd;

  /** What a chain reach gives. */
  export interface IReachResult {
    /** Each link's articulation, root to tip, within its limit. */
    rotations: IAutoMovieQuaternion[];

    /**
     * Metres from the point to the target after the solve: 0 when it is
     * reached, more when the target is out of reach or the limits stop the
     * chain short. The caller refuses or accepts it against its own tolerance.
     */
    residual: number;

    /**
     * Degrees between the tip's world attitude and `rotation`, when one was
     * asked.
     */
    turn?: number;

    /**
     * For `twoBone`, the distances from the root joint the point can reach,
     * metres, with no limit applied: the feasible range a refusal of an
     * out-of-reach target reports.
     */
    span?: ISpan;
  }

  /** A range of distances from the root joint, metres. */
  export interface ISpan {
    /** The nearest the point comes to the root joint, the chain folded. */
    near: number;

    /** The farthest the point reaches from the root joint, the chain straight. */
    far: number;
  }
}
