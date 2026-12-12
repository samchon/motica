import type { IAutoMovieQuaternion } from "../geometry/IAutoMovieQuaternion";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieProjectile } from "../physics/IAutoMovieProjectile";
import type { IAutoMovieMotionPropLaunchAimAngle } from "./IAutoMovieMotionPropLaunchAimAngle";
import type { IAutoMovieMotionPropLaunchAimSpeed } from "./IAutoMovieMotionPropLaunchAimSpeed";

/**
 * A planned prop release at an action-local time in seconds, with world
 * position in metres and world velocity in metres per second. Optional
 * orientation and projectile attitude pass to performance flight evaluation.
 */
export interface IAutoMovieMotionPropLaunch {
  /**
   * The prop that flies: a held prop the hand lets go, or one the action sets
   * on its way.
   */
  prop: string;

  /** Seconds from the action's start. */
  time: number;

  /** World metres at launch: where the prop's own origin is. */
  point: IAutoMovieVector3;

  /**
   * World metres per second from the planned release, including carrier velocity.
   */
  velocity: IAutoMovieVector3;

  /**
   * The prop's rotation at launch, prop to world; its displayed rotation then
   * when absent.
   */
  rotation?: IAutoMovieQuaternion;

  /**
   * How it turns in flight (`IAutoMovieProjectile.attitude`); its launch
   * rotation kept when absent.
   */
  attitude?: IAutoMovieProjectile.IAttitude;

  /**
   * Use a sphere of this radius about its prop-local centre, in metres. Its
   * rotation stays fixed in flight.
   */
  sphere?: IAutoMovieMotionPropLaunch.ISphere;

  /**
   * Aim from the displayed release to a world point at a given time, speed,
   * or elevation. A sphere aims its centre. Requires drag-free flight.
   */
  aim?:
    | IAutoMovieMotionPropLaunch.IAim
    | IAutoMovieMotionPropLaunchAimAngle
    | IAutoMovieMotionPropLaunchAimSpeed;

  /** The placed hand registration and clock of a planned rebound. */
  rebound?: IAutoMovieMotionPropLaunch.IRebound;

  /**
   * The launcher's hands that meet an incoming prop at this launch (a
   * deliberate deflection): the incoming flight's sweep leaves them to this
   * launch through its action, as a staged catch's hands are left to it. None
   * when absent.
   */
  touching?: readonly AutoMovieHumanSide[];

  /**
   * The earlier launch of the same prop that this one takes over in flight,
   * such as the rising ball a dribble push meets. Final flight admission
   * requires that launch to own the prop until this launch, the prop's frame to
   * match at the handover and every `touching` hand to reach its sphere.
   * Absent, the launch starts from a hold or from rest.
   */
  continues?: IAutoMovieMotionPropLaunch;
}

/** Named shapes of `IAutoMovieMotionPropLaunch`. */
export namespace IAutoMovieMotionPropLaunch {
  /** The `sphere` of `IAutoMovieMotionPropLaunch`. */
  export interface ISphere {
    /**
     * The finite positive collider radius, metres.
     *
     * @exclusiveMinimum 0
     */
    readonly radius: number;
    /** The centre relative to the displayed prop origin, local metres. */
    readonly centre: IAutoMovieVector3;
    /**
     * Optional nonnegative Coulomb friction for this launch's contacts. Absent,
     * use the body data.
     */
    readonly tangentialFriction?: number;
  }

  /** The `aim` of `IAutoMovieMotionPropLaunch`. */
  export interface IAim {
    /** World point the flight reaches, metres; a sphere aims its centre. */
    readonly point: IAutoMovieVector3;

    /**
     * Positive flight seconds from the displayed release to the point.
     *
     * @exclusiveMinimum 0
     */
    readonly duration: number;
  }

  /** A rebound's fixed attachment and level contact surface. */
  export interface IRebound {
    /** Action seconds at which the hand takes the prop back. */
    readonly time: number;

    /** The returning hand. */
    readonly side: AutoMovieHumanSide;

    /** The prop's stationary registration in that hand's grip frame. */
    readonly grip: IAutoMovieRigidTransform;

    /** The admitted level contact surface's world height, metres. */
    readonly floor: number;

    /** The normal speed returned by the contact, as a share. */
    readonly restitution: number;
  }
}
