import type {
  IAutoMovieEntity,
  IAutoMovieIndexedSoftCloth,
  IAutoMovieMotionEntityPlan,
  IAutoMovieConstraintError,
  IAutoMovieRigidTransform,
  IAutoMovieSoftBodyResolvedAnchor,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { capsuleExchange as capsuleExchangeImplementation } from "../internal/entity-interaction/cloth-motion/capsuleExchange";

/** Stage a pinned cloth patch in contact with a rigid scene prop. */
export namespace AutoMovieMotionCloth {
  /** A cloth patch, pin positions and a capsule prop at their shared cue. */
  export interface ICapsuleExchange<Link extends string> {
    /** Frictionless indexed cloth with no named states, authored anchors or colliders. */
    readonly domain: IAutoMovieIndexedSoftCloth;

    /** Film second of the initial state, before the first fixed step. */
    readonly start: number;

    /** World pin targets at consecutive fixed steps from zero, including both endpoints. */
    readonly pins: readonly (readonly IAutoMovieSoftBodyResolvedAnchor[])[];

    /** A single fixed root link with one positive-mass capsule body. */
    readonly prop: IAutoMovieEntity<Link>;

    /** Initial world placement of the prop root. */
    readonly from: IAutoMovieRigidTransform;

    /** Initial world linear velocity of the prop's center of mass, in metres per second. */
    readonly velocity: IAutoMovieVector3;

    /** Enable fixed-axis rotation and its contact response. Omit to hold the initial attitude. */
    readonly rotation?: IFixedAxisRotation;

    /**
     * Read the prop's prepared motion between keys after certifying every step
     * clear. `clear-translation` requires fixed attitude. `clear-fixed-axis`
     * requires a fixed world axis and follows the prop's release rates around
     * its moving center of mass. Omit to hold each pose.
     */
    readonly playback?: "clear-translation" | "clear-fixed-axis";
  }

  /** A single rotational degree of freedom through the translating center of mass. */
  export interface IFixedAxisRotation {
    /** Fixed world direction with finite components and nonzero magnitude. */
    readonly axis: IAutoMovieVector3;

    /**
     * Positive finite moment of inertia about this axis, in kilogram square metres.
     *
     * @exclusiveMinimum 0
     */
    readonly momentOfInertia: number;

    /** Signed angular velocity about the world axis at release, in radians per second. Defaults to zero. */
    readonly initialAngularVelocity?: number;
  }

  /** The completed cloth step and the prop's velocity leaving that step. */
  export interface ICapsuleExchangeSample {
    /** Absolute completed step of the cloth's domain. */
    readonly step: number;

    /** World particle positions in metres, packed xyz in domain order. */
    readonly positions: readonly number[];

    /** World particle velocities in metres per second, in the same order. Pins read zero. */
    readonly velocities: readonly number[];

    /** The center of mass's world velocity for the next step, in metres per second. */
    readonly propVelocity: Readonly<IAutoMovieVector3>;
  }

  /** The coupled cloth and rigid prop, read on the same film clock. */
  export interface ICapsuleExchangePlan<Link extends string> {
    /** The prop's entity plan. The root holds between keys by default. */
    readonly prop: IAutoMovieMotionEntityPlan<Link>;

    /** Triangle indices into the displayed cloth particle positions. */
    readonly indices: readonly number[];

    /** Read the latest completed step. Outside the authored span, hold the nearer endpoint. */
    at(t: number): ICapsuleExchangeSample;
  }

  /** A prepared exchange or located findings before a playable exchange exists. */
  export type ICapsuleExchangeResult<Link extends string> = IAutoMovieResult<
    ICapsuleExchangePlan<Link>,
    IAutoMovieConstraintError,
    null
  >;

  /**
   * Prepare a frictionless exchange between one pinned patch and one capsule.
   *
   * Each fixed step advances the prop from its current rates, then solves the
   * cloth against that capsule placement. The opposite normal particle
   * impulses set the prop's next linear velocity and, with rotation enabled,
   * its rate about the fixed world axis; the first step uses the authored
   * angular velocity. An unauthored centre is the capsule midpoint. Only the
   * normal impulses act on the prop, and contacts are discrete, on particles.
   * Preparation refuses particle overlap at entry and pin overlap at any
   * step. Both clear playback modes need a separation certificate for every
   * step and refuse contact projection. The cloth holds each completed state.
   *
   * @param props The patch, consecutive targets for the same nonempty pin set,
   *   and finite-mass scene prop at the authored film cue.
   * @returns Coupled cloth samples and a prop plan, or a null value with located input violations.
   */
  export function capsuleExchange<Link extends string>(
    props: ICapsuleExchange<Link>,
  ): ICapsuleExchangeResult<Link> {
    return capsuleExchangeImplementation<Link>(props);
  }
}
