import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMoviePhysicalBalance } from "./IAutoMoviePhysicalBalance";
import type { IAutoMovieStepPlanner } from "./IAutoMovieStepPlanner";

/** Every field needed to continue balance recovery from a checkpoint. */
export interface IAutoMoviePhysicalRecoveryState {
  /** Last physical assessment. */
  last: IAutoMoviePhysicalBalance.IResult["state"];

  /** A two-support body's active support swing, if any. */
  swing?: IAutoMovieStepPlanner.IStep;

  /**
   * A four-support body's swings under way, by endpoint bone. A quadruped gait
   * swings up to two legs at once, as in IHMC's quadruped controller.
   */
  swings?: Record<string, IAutoMovieStepPlanner.IStep>;

  /** Step requests and their measured resolutions, in time order. */
  steps: IAutoMoviePhysicalRecoveryState.IStepRecord[];

  /** Completed landing offsets relative to authored support goals. */
  offsets: Record<string, IAutoMovieVector3>;

  /** Horizontal body displacement adopted at the latest confirmed landing. */
  rootOffset?: IAutoMovieVector3;

  /** Confirmed landings and their adopted goal offsets. */
  landings?: IAutoMoviePhysicalRecoveryState.ILanding[];

  /**
   * Authored limb swings or strikes that took back an endpoint's accepted
   * recovery placement.
   */
  handoffs?: IAutoMoviePhysicalRecoveryState.IHandoff[];

  /** Whether a landing timed out; a timeout withdraws support. */
  failedLanding?: boolean;

  /** Start of continuously unrecoverable support loss, seconds. */
  lostSince?: number;

  /**
   * Start of a continuously out-of-support capture point, seconds, including
   * initial contact settling.
   */
  outsideSince?: number;

  /** Monotone support-plan revision that invalidates transient motor goals. */
  revision?: number;

  /** Each stance foot's seating under edge-lift hysteresis, by bone. */
  seating?: Record<string, IAutoMoviePhysicalRecoveryState.ISeatingEntry>;

  /** The authored capture point and its rate this substep. */
  desired?: IAutoMoviePhysicalRecoveryState.IDesired;

  /**
   * The inputs of the response to a stated disturbance, prepared at its first
   * push and prepared again from them on a resume.
   */
  span?: IAutoMoviePhysicalRecoveryState.ISpan;

  /** The capture-point feedback controller, after IHMC's ICPController. */
  icp?: IAutoMoviePhysicalRecoveryState.IIcp;

  /**
   * The pendulum rate sqrt(g / z0), per second, at the authored centre of
   * mass's height when the controller first ran. It is IHMC's omega0, held for
   * the run.
   */
  omega?: number;

  /** The centre-of-pressure integral and its last commanded point. */
  pressure?: IAutoMoviePhysicalRecoveryState.IPressure;
}

/** Named shapes of `IAutoMoviePhysicalRecoveryState`. */
export namespace IAutoMoviePhysicalRecoveryState {
  /** One step request and, once resolved, how it ended. */
  export interface IStepRecord extends IAutoMovieStepPlanner.IStep {
    /** Absent while unresolved; written on the request when it resolves. */
    resolved?: IStepResolution;
  }

  /** How and when a step request resolved. */
  export interface IStepResolution {
    /** Local simulation time of the resolution, seconds. */
    time: number;

    /** Measured landing, cancellation by authored ownership, or timeout. */
    status: "landed" | "cancelled" | "failed";
  }

  /** One element of `landings` of `IAutoMoviePhysicalRecoveryState`. */
  export interface ILanding {
    /**
     * Endpoint bone whose loaded, sufficiently near and slow landing was
     * accepted.
     */
    bone: string;
    /** Actual local simulation time of acceptance in seconds. */
    time: number;
    /** Copied measured support-point position in world metres. */
    position: IAutoMovieVector3;
    /**
     * Adopted horizontal endpoint displacement from authored goal in metres; y
     * is zero.
     */
    offset?: IAutoMovieVector3;
    /**
     * Adopted horizontal root displacement from authored root pose in world
     * metres.
     */
    rootOffset?: IAutoMovieVector3;
  }

  /** One element of `handoffs` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IHandoff {
    /** Bone whose retained recovery offset was removed by authored ownership. */
    bone: string;
    /** Local simulation seconds when that offset was removed. */
    time: number;
  }

  /** The `anchor` of `seating` of `IAutoMoviePhysicalRecoveryState`. */
  export interface ISeatingEntryAnchor {
    /**
     * The foot's actual support point, world metres, latched when its stance
     * began or when it last touched again.
     */
    point: IAutoMovieVector3;

    /** The foot's rotation latched with `point`, world frame. */
    rotation: IAutoMovieQuaternion;
  }

  /** The `position` of `desired` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IDesiredPosition {
    /** The planned capture point's world x, metres. */
    x: number;

    /** The planned capture point's world z, metres. */
    z: number;
  }

  /** The `velocity` of `desired` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IDesiredVelocity {
    /** The planned capture point's rate along world x, metres per second. */
    x: number;

    /** The planned capture point's rate along world z, metres per second. */
    z: number;
  }

  /**
   * The `origin` of `frame` of one element of `feet` of `span` of
   * `IAutoMoviePhysicalRecoveryState`.
   */
  export interface ISpanFeetItemFrameOrigin {
    /** The sole frame origin's world x, metres. */
    x: number;

    /** The sole frame origin's world z, metres. */
    z: number;
  }

  /**
   * The `forward` of `frame` of one element of `feet` of `span` of
   * `IAutoMoviePhysicalRecoveryState`.
   */
  export interface ISpanFeetItemFrameForward {
    /** The sole's forward direction along world x. */
    x: number;

    /** The sole's forward direction along world z. */
    z: number;
  }

  /**
   * One element of `polygon` of one element of `feet` of `span` of
   * `IAutoMoviePhysicalRecoveryState`.
   */
  export interface ISpanFeetItemPolygonItem {
    /** The outline point's distance forward in the sole frame, metres. */
    x: number;

    /** The outline point's distance to the left in the sole frame, metres. */
    y: number;
  }

  /**
   * The `position` of `authored` of `span` of
   * `IAutoMoviePhysicalRecoveryState`.
   */
  export interface ISpanAuthoredPosition {
    /** The authored capture point's world x at the push, metres. */
    x: number;

    /** The authored capture point's world z at the push, metres. */
    z: number;
  }

  /**
   * The `velocity` of `authored` of `span` of
   * `IAutoMoviePhysicalRecoveryState`.
   */
  export interface ISpanAuthoredVelocity {
    /**
     * The authored capture point's rate along world x at the push, metres per
     * second.
     */
    x: number;

    /**
     * The authored capture point's rate along world z at the push, metres per
     * second.
     */
    z: number;
  }

  /** One element of `pushes` of `span` of `IAutoMoviePhysicalRecoveryState`. */
  export interface ISpanPush {
    /** The later push's time, local seconds. */
    time: number;

    /**
     * The push's jump in the centre of mass's velocity, world metres per
     * second.
     */
    velocity: IAutoMovieVector3;
  }

  /** The `copDelta` of `icp` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IIcpCopDelta {
    /** The last centre-of-pressure feedback along world x, metres. */
    x: number;

    /** The last centre-of-pressure feedback along world z, metres. */
    y: number;
  }

  /** The `cmpDelta` of `icp` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IIcpCmpDelta {
    /** The last pivot offset along world x, metres. */
    x: number;

    /** The last pivot offset along world z, metres. */
    y: number;
  }

  /**
   * The `integral` of `integrator` of `icp` of
   * `IAutoMoviePhysicalRecoveryState`.
   */
  export interface IIcpIntegratorIntegral {
    /** The smart integrator's integral along world x, metres. */
    x: number;

    /** The smart integrator's integral along world z, metres. */
    y: number;
  }

  /** The `bias` of `pressure` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IPressureBias {
    /** The centre-of-pressure bias along world x, metres. */
    x: number;

    /** The centre-of-pressure bias along world z, metres. */
    z: number;
  }

  /** The `acceleration` of `pressure` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IPressureAcceleration {
    /**
     * The low-passed centre-of-mass acceleration along world x, metres per
     * second squared.
     */
    x: number;

    /**
     * The low-passed centre-of-mass acceleration along world z, metres per
     * second squared.
     */
    z: number;
  }

  /** The `velocity` of `pressure` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IPressureVelocity {
    /**
     * The centre-of-mass velocity the acceleration was last read from, along
     * world x, metres per second.
     */
    x: number;

    /**
     * The centre-of-mass velocity the acceleration was last read from, along
     * world z, metres per second.
     */
    z: number;
  }

  /** The `command` of `pressure` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IPressureCommand {
    /** The last commanded centre of pressure's world x, metres. */
    x: number;

    /** The last commanded centre of pressure's world z, metres. */
    z: number;
  }

  /** The `seating` of `IAutoMoviePhysicalRecoveryState`. */
  export interface ISeatingEntry {
    /** Whether the foot's sole is flat on its plant. */
    seated: boolean;

    /**
     * The second the present seating, or the pending change to it, began, local
     * seconds.
     */
    start: number;

    /**
     * The bearing share in [0, 1], ramping toward whether the foot is grounded.
     *
     * @minimum 0
     * @maximum 1
     */
    bearing?: number;

    /**
     * The flatness share in [0, 1], ramping toward whether the foot is grounded
     * and seated.
     *
     * @minimum 0
     * @maximum 1
     */
    flat?: number;

    /**
     * The low-passed measured floor load, newtons, which decides lift-off and
     * touchdown only.
     */
    load?: number;

    /**
     * The entry share in [0, 1]: zero while the foot is out of contact and
     * unloaded, ramping in once it touches again.
     *
     * @minimum 0
     * @maximum 1
     */
    entry?: number;

    /** The sole's own height spread latched when its stance began, metres. */
    relief?: number;

    /**
     * The foot's actual support point and rotation, latched when its stance
     * began or when it last touched again, world frame.
     */
    anchor?: IAutoMoviePhysicalRecoveryState.ISeatingEntryAnchor;
  }

  /** The `desired` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IDesired {
    /** The planned capture point this substep, world x and z, metres. */
    position: IAutoMoviePhysicalRecoveryState.IDesiredPosition;

    /** The planned capture point's rate, world x and z, metres per second. */
    velocity: IAutoMoviePhysicalRecoveryState.IDesiredVelocity;
  }

  /**
   * The `frame` of one element of `feet` of `span` of
   * `IAutoMoviePhysicalRecoveryState`.
   */
  export interface ISpanFeetItemFrame {
    /** The sole frame's origin, world x and z, metres. */
    origin: IAutoMoviePhysicalRecoveryState.ISpanFeetItemFrameOrigin;

    /** The sole frame's forward direction, world x and z. */
    forward: IAutoMoviePhysicalRecoveryState.ISpanFeetItemFrameForward;
  }

  /** The `authored` of `span` of `IAutoMoviePhysicalRecoveryState`. */
  export interface ISpanAuthored {
    /** The authored capture point at the push, world x and z, metres. */
    position: IAutoMoviePhysicalRecoveryState.ISpanAuthoredPosition;

    /**
     * The authored capture point's rate at the push, world x and z, metres per
     * second.
     */
    velocity: IAutoMoviePhysicalRecoveryState.ISpanAuthoredVelocity;
  }

  /** The `integrator` of `icp` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IIcpIntegrator {
    /** Whether the smart integrator is stuck. */
    stuck: boolean;

    /** The smart integrator's integral, world x and z metres as x and y. */
    integral: IAutoMoviePhysicalRecoveryState.IIcpIntegratorIntegral;
  }

  /** The `pressure` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IPressure {
    /** The centre-of-pressure bias, world x and z, metres. */
    bias: IAutoMoviePhysicalRecoveryState.IPressureBias;

    /**
     * The low-passed horizontal centre-of-mass acceleration, world x and z,
     * metres per second squared.
     */
    acceleration: IAutoMoviePhysicalRecoveryState.IPressureAcceleration;

    /**
     * The centre-of-mass velocity the acceleration was last read from, world x
     * and z, metres per second.
     */
    velocity?: IAutoMoviePhysicalRecoveryState.IPressureVelocity;

    /** The limb swinging when the integral was last advanced. */
    swing?: string;

    /** The last commanded centre of pressure, world x and z, metres. */
    command?: IAutoMoviePhysicalRecoveryState.IPressureCommand;
  }

  /** One element of `feet` of `span` of `IAutoMoviePhysicalRecoveryState`. */
  export interface ISpanFeetItem {
    /** The planted foot's endpoint bone. */
    bone: string;

    /** The planted foot's side. */
    side: "left" | "right";

    /** The sole's frame, world x and z. */
    frame: IAutoMoviePhysicalRecoveryState.ISpanFeetItemFrame;

    /** The sole's outline in its frame, x forward and y to the left, metres. */
    polygon: IAutoMoviePhysicalRecoveryState.ISpanFeetItemPolygonItem[];
  }

  /** The `icp` of `IAutoMoviePhysicalRecoveryState`. */
  export interface IIcp {
    /** The last centre-of-pressure feedback, world x and z metres as x and y. */
    copDelta: IAutoMoviePhysicalRecoveryState.IIcpCopDelta;

    /** The last pivot offset, world x and z metres as x and y. */
    cmpDelta: IAutoMoviePhysicalRecoveryState.IIcpCmpDelta;

    /** The smart integrator's stuck flag and integral. */
    integrator: IAutoMoviePhysicalRecoveryState.IIcpIntegrator;

    /**
     * Whether the controller was just initialized, so its next update leaves
     * the feedback unlimited.
     */
    ignoreRateLimit: boolean;

    /** How many updates the controller's program has failed. */
    failures: number;

    /**
     * The walking state the controller last ran in: the swinging limbs joined
     * by `+`, empty in double support. A change initializes the controller.
     */
    key: string;
  }

  /** The `span` of `IAutoMoviePhysicalRecoveryState`. */
  export interface ISpan {
    /** The first push's time, local seconds. */
    time: number;

    /** The centre of mass just after the push, world metres. */
    center: IAutoMovieVector3;

    /**
     * The centre of mass's velocity just after the push, world metres per
     * second.
     */
    velocity: IAutoMovieVector3;

    /** The pendulum's rate, per second. */
    omega: number;

    /** The body's mass, kilograms. */
    mass: number;

    /** Gravity's magnitude, metres per second squared. */
    gravity: number;

    /** The planted feet. */
    feet: IAutoMoviePhysicalRecoveryState.ISpanFeetItem[];

    /** The authored capture point and its rate at the push. */
    authored: IAutoMoviePhysicalRecoveryState.ISpanAuthored;

    /** The later pushes, each its time and velocity jump. */
    pushes?: IAutoMoviePhysicalRecoveryState.ISpanPush[];

    /** The policy's longest step, metres. */
    maximumStep: number;

    /** The policy's reaction time before a step, seconds; zero when absent. */
    reactionDelay?: number;

    /** The floor's height, world metres. */
    floor: number;
  }
}
