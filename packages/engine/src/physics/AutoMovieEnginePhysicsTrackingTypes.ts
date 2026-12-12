import type {
  IAutoMovieAdvancePhysicalBalance,
  IAutoMovieContactReceipt,
  IAutoMovieFootfallPattern,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalRecoveryState,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieRigidTransform,
  IAutoMovieSamplePhysicalTarget,
  IAutoMovieTrackPhysicalBalanceTargets,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEngineXpbdBody } from "./AutoMovieEngineXpbdBody";
import type { AutoMovieEngineXpbdWorld } from "./AutoMovieEngineXpbdWorld";
import type { IAutoMovieEnginePhysicalBinding } from "./IAutoMovieEnginePhysicalBinding";

/** Input and result types of the root and support tracking operations. */
export namespace AutoMovieEnginePhysicsTrackingTypes {
  /** The fitted balance targets and their interval state. */
  export type IBalanceTargetsResult =
    IAutoMovieTrackPhysicalBalanceTargets.IResult;

  /** The interval scene after contact-target planning, when available. */
  export type IContactTargetsResult =
    | Record<string, Record<string, IAutoMovieRigidTransform>>
    | undefined;

  /** The bounded force and torque applied to a root body. */
  export interface IRootExternalResult {
    /** World force, newtons. */
    force: IAutoMovieVector3;
    /** World torque, N m. */
    torque: IAutoMovieVector3;
  }

  /** Support transition fields populated on a root task. */
  export type IRootTransitionsResult = Pick<
    AutoMovieEngineXpbdWorld.IRootTask,
    "bounds" | "released" | "stance"
  >;

  /** One balance-posture tick of a body with an active balance policy. */
  export interface IBalanceTargetsInput {
    /** The admitted settings and provider. */
    settings: IAutoMoviePhysicalSimulationInput.IInput;

    /** The body, whose balance policy is active. */
    body: IAutoMoviePhysicalSimulationInput.IBody;

    /** The native wrappers and transient interval plans. */
    bound: IAutoMovieEnginePhysicalBinding;

    /** The enclosing interval and native substep clock. */
    step: number;

    /** The current exact native tick time, seconds. */
    seconds: number;

    /** The actual root segment. */
    root: IAutoMoviePhysicalSegment;

    /** The full sampled motor references by bone, updated together. */
    goals: Record<string, IAutoMovieSamplePhysicalTarget.IResult>;

    /** The current declared ownership and effort. */
    target: IAutoMoviePhysicalSimulationInput.ITarget;

    /** The measured stance owners. */
    planted: readonly string[];

    /**
     * The causal recovery trajectory and accepted placements.
     *
     * A revision invalidates an in-interval plan.
     */
    state: IAutoMoviePhysicalRecoveryState;

    /**
     * A lifted swing's driven path, and a diagonal partner's.
     *
     * Absent, the policy's clearance.
     */
    path?: IAutoMovieAdvancePhysicalBalance.IResultSwing;
  }

  /** The other members of a body's contact group. */
  export interface IContactTargetsPeers {
    /** Receipts that can withdraw another group member's target. */
    readonly contacts: readonly IAutoMovieContactReceipt[];

    /** Every body's balance state by body, for the other group members. */
    readonly recovery: Readonly<
      Record<string, IAutoMoviePhysicalRecoveryState>
    >;
  }

  /** One root-support tick of a body with support tracking. */
  export interface IRootSupportTargetsInput {
    /** The admitted provider and endpoint budget. */
    body: IAutoMoviePhysicalSimulationInput.IBody;

    /** The native ownership and cached plans. */
    bound: IAutoMovieEnginePhysicalBinding;

    /** The current declared endpoint effort. */
    target: IAutoMoviePhysicalSimulationInput.ITarget;

    /** The current motor references by bone, updated together. */
    goals: Record<string, IAutoMovieSamplePhysicalTarget.IResult>;

    /** The root's actual native pose and authority. */
    root: IRootSupportRoot;

    /** The coordinates balance posture already owns. */
    excluded: readonly string[];

    /** The enclosing cache interval. */
    step: number;

    /** The native tick time, seconds. */
    seconds: number;

    /** The declared native ticks per second. */
    nativeRate: number;

    /** The recovery-state revision, shared with preceding posture fits. */
    revision: number;

    /**
     * The positive declared cache frequency, per second.
     *
     * @exclusiveMinimum 0
     */
    rate: number;
  }

  /** A root's actual pose and whether the simulation drives it. */
  export interface IRootSupportRoot {
    /** The root bone. */
    bone: string;

    /** The root's actual pose, world. */
    pose: IAutoMovieRigidTransform;

    /** Whether the root is a dynamic body. */
    dynamic: boolean;
  }

  /** One substep's root tracking demand. */
  export interface IRootExternalInput {
    /** The admitted gravity and floor. */
    settings: Pick<
      IAutoMoviePhysicalSimulationInput.IInput,
      "gravity" | "floor"
    >;

    /** The body. */
    body: IAutoMoviePhysicalSimulationInput.IBody;

    /** The root's native body. */
    base: AutoMovieEngineXpbdBody;

    /** The root's goal position, world metres. */
    rootGoal: IAutoMovieVector3;

    /** The root's sampled intent, its velocity included. */
    rootIntent: IAutoMovieSamplePhysicalTarget.IResult;

    /**
     * The root's tracking strength in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    strength: number;

    /** The orientation servo's torque about the root, world N m. */
    orientation: IAutoMovieVector3;

    /** The declared gravity-compensation moment about the root, world N m. */
    gravity: IAutoMovieVector3;

    /** The substep, seconds. */
    dt: number;
  }

  /** The stance a root task's support transitions are read from. */
  export interface IRootTransitionsInput {
    /** The footfall pattern's limbs. */
    pattern: readonly IAutoMovieFootfallPattern.ILimb[];

    /** The body's profile, whose segments the native ones follow. */
    profile: IAutoMoviePhysicalProfile;

    /** The body's native segments. */
    segments: readonly AutoMovieEngineXpbdBody[];

    /** The planted stance limbs. */
    stance: readonly IAutoMovieFootfallPattern.ILimb[];

    /** The limbs asked to step. */
    requested: readonly string[];

    /** The limbs lifted. */
    lifted: readonly string[];

    /** Each stance foot's seating shares by bone; absent, none ramps. */
    seating?: Readonly<Record<string, IRootTransitionsSeating>>;

    /** The root force's vertical share the supports bear, newtons. */
    force: number;
  }

  /** A stance foot's ramping shares. */
  export interface IRootTransitionsSeating {
    /**
     * Its bearing share in [0, 1]; absent, full.
     *
     * @minimum 0
     * @maximum 1
     */
    bearing?: number;

    /**
     * Its entry share in [0, 1]; absent, full.
     *
     * @minimum 0
     * @maximum 1
     */
    entry?: number;
  }
}
