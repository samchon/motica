import type {
  IAutoMovieCollectPhysicalSupports,
  IAutoMoviePhysicalSimulationInput,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieSamplePhysicalTarget,
  IAutoMovieVector3,
} from "@automovie/interface";

import { physicalRootMoment } from "../internal/physical-root-tracking/physicalRootMoment";
import { preparePhysicalRootTracking } from "../internal/physical-root-tracking/preparePhysicalRootTracking";
import { AutoMovieEnginePhysicalIcpController } from "./AutoMovieEnginePhysicalIcpController";
import type { AutoMovieEnginePhysicalStanceBalance } from "./AutoMovieEnginePhysicalStanceBalance";
import type { AutoMovieEngineXpbdBody } from "./AutoMovieEngineXpbdBody";
import type { IAutoMovieEnginePhysicalBalanceTrace } from "./IAutoMovieEnginePhysicalBalanceTrace";
import type { IAutoMovieEnginePhysicalBinding } from "./IAutoMovieEnginePhysicalBinding";

/** The root tracker's stance moment and input. */
export namespace AutoMovieEnginePhysicalRootTracking {
  /**
   * Prepare a body's root tracking of one bounded root demand.
   *
   * Pure functions compute the demand: the trunk servo, the momentum task and
   * integral (`AutoMovieEnginePhysicalRootDemand`), and the transitions and
   * bounds. This applies it, as the whole-body solve's root task under
   * internal actuation, otherwise as an external wrench on the root.
   *
   * @param prepared The settings, the body, its native maps and root and the
   *   integration duration.
   * @returns From the pre-integration state the endpoint and joint controllers
   *   use, what the root's tracking leaves the joints' references, the hip
   *   strategy's axis while it turns the trunk, and the states and the
   *   diagnostic its caller keeps.
   */
  export function prepareTrack(
    prepared: IPrepareInput,
  ): (
    input: AutoMovieEnginePhysicalRootTracking.IInput,
  ) => AutoMovieEnginePhysicalRootTracking.IResult {
    return preparePhysicalRootTracking(prepared);
  }

  /**
   * The moment the stance supports bear about the body, world N m.
   *
   * The trunk servo's moment plus each swinging hip's torque, since the
   * stance hips take `τ_stance = -τ_torso - τ_swing` (Yin et al. 2007, 3.2;
   * Pratt et al., M2V2, VII-D2, VII-E4). A swing hip's demand is never
   * trimmed to make room for the trunk.
   *
   * @param input The trunk's servo moment and each swinging hip's torque on its
   *   thigh, world N m.
   * @returns Their sum, world N m.
   */
  export function moment(input: IMomentInput): IAutoMovieVector3 {
    return physicalRootMoment(input);
  }

  /** What the root's tracking leaves the joints' references. */
  export interface IResult {
    /**
     * The unit world axis the hip strategy turns the trunk about this step.
     *
     * The stance hips release it; absent without a hip strategy.
     */
    release?: IAutoMovieVector3;

    /** The centre-of-pressure integral after this step, while one is kept. */
    integral?: AutoMovieEnginePhysicalStanceBalance.IIntegral;

    /** The capture-point controller's state and walking state, if it ran. */
    icp?: IIcpState;

    /** The task's feasible split over the support, at the cache's instants. */
    supportWrench?: IAutoMovieEnginePhysicalBinding["supportWrenches"][number];

    /** The stance's demand as traced, while a stance is planted. */
    trace?: IAutoMovieEnginePhysicalBalanceTrace;
  }

  /** What every step of a body's root tracking shares. */
  export interface IPrepareInput {
    /** Admitted global physical settings. */
    settings: Pick<
      IAutoMoviePhysicalSimulationInput.IInput,
      "gravity" | "floor" | "rate" | "substeps"
    >;
    /** Admitted provider and controller. */
    body: IAutoMoviePhysicalSimulationInput.IBody;
    /** Transient native maps. */
    bound: Pick<
      IAutoMovieEnginePhysicalBinding,
      "ids" | "bones" | "segments" | "joints" | "order"
    >;
    /** Native root wrapper. */
    base: AutoMovieEngineXpbdBody;
    /** Native integration duration. */
    dt: number;
  }

  /** The same pre-integration state used by endpoint and joint controllers. */
  export interface IInput {
    /** Whether the root is currently dynamically owned. */
    rootDynamic: boolean;
    /** Independent root motor intent captured before actual-root fitting. */
    rootIntent: IAutoMovieSamplePhysicalTarget.IResult;
    /** Effective effort after physical balance assessment. */
    target: IAutoMoviePhysicalSimulationInput.ITarget;
    /** Recovery's bounded virtual root-position intent. */
    rootShift?: IAutoMovieVector3;
    /** The stance carriers' planted poses: authored, moved by a landed step. */
    planted?: Readonly<
      Record<string, IAutoMovieRigidTransform>
    >;
    /** Each stance foot's seating and ramped bearing and flatness shares. */
    seating?: Readonly<Record<string, IInputSeatingEntry>>;
    /**
     * The authored centre of mass moved with any landed step, world metres.
     *
     * Internal actuation balances it.
     */
    center?: IAutoMovieVector3;
    /** Whether a recovery step has landed on a new support polygon. */
    landed?: boolean;
    /** The centre-of-pressure integral's persisted state. */
    integral?: AutoMovieEnginePhysicalStanceBalance.IIntegral;
    /** The capture-point controller's state and its last walking state. */
    icp?: IIcpState;
    /** The plan's pendulum rate this substep, per second, if it set one. */
    omega?: number;
    /**
     * The planned capture point and rate this substep, world X and Z.
     *
     * Absent, the authored centre of mass's at rest.
     */
    desired?: IInputDesired;
    /** Whether an external push lands on the body this control frame. */
    pushed?: boolean;
    /** Declared gravity-compensation moment about the root. */
    gravity: IAutoMovieVector3;
    /** Internal Cartesian moments accumulate into bounded joint motors. */
    actuation?: (
      | IAutoMovieVector3
      | undefined
    )[];
    /** Solved floor witnesses with their impulses and centres of pressure. */
    supports: IAutoMovieCollectPhysicalSupports.ISupport[];
    /** Endpoints recovery owns: lifted swing limbs, both of a diagonal pair. */
    recoveryBones?: readonly string[];
    /** Limbs asked to step but not lifted yet, their shares ramping out. */
    requested?: readonly string[];
    /** Enclosing cache interval. */
    step: number;
    /** Exact declared native tick time, seconds. */
    t: number;

    /** The momentum task's reference: segment goals with the root offset. */
    goals: Readonly<Record<string, IAutoMovieSamplePhysicalTarget.IResult>>;
  }

  /** The capture-point controller's state and the walking state it ran in. */
  export interface IIcpState
    extends AutoMovieEnginePhysicalIcpController.IState {
    /** The walking state's key the controller last ran in. */
    key: string;
  }

  /** The desired object of {@link IInput}. */
  export interface IInputDesired {
    /** The planned capture point this substep, world x and z, metres. */
    position: IInputDesiredPosition;
    /** The planned capture point's rate, world x and z, metres per second. */
    velocity: IInputDesiredVelocity;
  }

  /** The planned capture point's rate, world x and z, metres per second. */
  export interface IInputDesiredVelocity {
    /** The world x velocity, metres per second. */
    x: number;
    /** The world z velocity, metres per second. */
    z: number;
  }

  /** The planned capture point, world x and z, metres. */
  export interface IInputDesiredPosition {
    /** The world x coordinate, metres. */
    x: number;
    /** The world z coordinate, metres. */
    z: number;
  }

  /** The `seating` of `IInput`. */
  export interface IInputSeatingEntry {
    /** Whether the foot's sole is flat on its plant. */
    seated: boolean;
    /** When the present seating or its pending change began, local seconds. */
    start: number;
    /**
     * The bearing share in [0, 1], ramping toward grounded.
     *
     * @minimum 0
     * @maximum 1
     */
    bearing?: number;
    /**
     * The flatness share in [0, 1], ramping toward grounded and seated.
     *
     * @minimum 0
     * @maximum 1
     */
    flat?: number;
    /** The low-passed floor load, newtons, deciding lift-off and touchdown. */
    load?: number;
    /**
     * The entry share in [0, 1]: zero while unloaded, ramping in on touch.
     *
     * @minimum 0
     * @maximum 1
     */
    entry?: number;
    /** The sole's own height spread latched when its stance began, metres. */
    relief?: number;
    /** The foot's world support point and rotation, latched at touchdown. */
    anchor?: IInputSeatingEntryAnchor;
  }

  /** The `input` argument of `moment`. */
  export interface IMomentInput {
    /** The trunk's orientation servo moment, world N m. */
    trunk: IAutoMovieVector3;
    /** Each swinging hip's torque on its thigh, world N m. */
    swings: readonly IAutoMovieVector3[];
  }

  /** The `anchor` of `seating` of `IInput`. */
  export interface IInputSeatingEntryAnchor {
    /** The foot's support point, world metres, latched at touchdown. */
    point: IAutoMovieVector3;
    /** The foot's rotation latched with `point`, world frame. */
    rotation: IAutoMovieQuaternion;
  }
}
