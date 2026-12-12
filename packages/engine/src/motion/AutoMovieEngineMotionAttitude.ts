import type {
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { attitudePrepareCoordinated } from "../internal/motion-attitude/attitudePrepareCoordinated";
import { attitudePrepareLimit } from "../internal/motion-attitude/attitudePrepareLimit";
import { attitudePrepareSlew } from "../internal/motion-attitude/attitudePrepareSlew";
import { AutoMovieEngineGravity } from "../physics/AutoMovieEngineGravity";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * How a body is turned: banked by its acceleration, slewed from one attitude to
 * another, or held to a greatest turning speed.
 *
 * Use it for aircraft, drones, birds, spacecraft and any joint whose turning
 * speed is bounded. For a two-wheeler's lean use
 * `AutoMovieEngineMotionVehicle.prepareLean`, and for a rotation between keys
 * `AutoMovieEngineMotionKeyCurve.prepareRotation`.
 *
 * Skill and seed change nothing here.
 */
export namespace AutoMovieEngineMotionAttitude {
  /** A body carried by one force along its own up axis. */
  export interface ICoordinated {
    /** The body's acceleration, world metres per second squared. */
    acceleration: IAutoMovieVector3;

    /** The world direction the nose points along, any nonzero length. */
    forward: IAutoMovieVector3;
  }

  /** A coordinated attitude. */
  export interface ICoordinatedResult {
    /**
     * The attitude: +Y along the carrying force and +Z as near `forward` as
     * that leaves.
     */
    rotation: IAutoMovieQuaternion;

    /** The angle of +Y from straight against gravity, degrees, 0 to 180. */
    tilt: number;

    /**
     * The bank about the nose, degrees, positive toward the body's left; 0 with
     * the nose along gravity.
     */
    bank: number;

    /** The carrying force over the weight; 1 in level unaccelerated flight. */
    load: number;
  }

  /** Why a coordinated attitude is refused. */
  export type CoordinatedRefusal = "freefall" | "forward";

  /**
   * Turns a body so the force along its up axis gives it its acceleration.
   *
   * A level turn of curvature `κ` at speed `v` banks by `atan(v² κ / g)`. A
   * body accelerating level at `a` tilts by `atan(a / g)`.
   *
   * Follows the flat outputs of Mellinger and Kumar 2011, "Minimum snap
   * trajectory generation and control for quadrotors", section III.
   *
   * @param source Gravity, copied in world metres per second squared.
   * @returns The reader of an acceleration and nose direction: the attitude, or
   *   a refusal: `freefall` when the acceleration is gravity's own, which
   *   leaves no force (keep the attitude before it); `forward` when the nose
   *   lies along the force (give another direction).
   */
  export function prepareCoordinated(
    source: IAutoMovieVector3 = AutoMovieEngineGravity.DOWN,
  ): (
    props: ICoordinated,
  ) =>
    IAutoMovieResult<ICoordinatedResult, IAutoMovieEngineKernelError<CoordinatedRefusal>, null> {
    const read: ReturnType<typeof attitudePrepareCoordinated> =
      attitudePrepareCoordinated(source);
    return (
      props: ICoordinated,
    ): IAutoMovieResult<ICoordinatedResult, IAutoMovieEngineKernelError<CoordinatedRefusal>, null> =>
      admitKernelResult(read(props));
  }

  /** A rest-to-rest turn from one attitude to another. */
  export interface ISlew {
    /** The attitude turned from. */
    from: IAutoMovieQuaternion;

    /** The attitude turned to. */
    to: IAutoMovieQuaternion;

    /** The film second the turn begins. */
    start: number;

    /**
     * The greatest turning speed, degrees per second, positive.
     *
     * @exclusiveMinimum 0
     */
    rate: number;

    /**
     * The greatest change of turning speed, degrees per second squared,
     * positive.
     *
     * @exclusiveMinimum 0
     */
    acceleration: number;

    /**
     * The greatest jerk, degrees per second cubed, positive.
     *
     * @exclusiveMinimum 0
     */
    jerk: number;
  }

  /** A rotation with its turning speed. */
  export interface IState {
    /** The rotation, a unit quaternion. */
    rotation: IAutoMovieQuaternion;

    /** The angular velocity, a world axis scaled by radians per second. */
    angularVelocity: IAutoMovieVector3;
  }

  /** A prepared turn. */
  export interface ISlewPlan {
    /** The film second the turn begins. */
    start: number;

    /** The film second it ends at rest. */
    end: number;

    /** The angle turned, degrees, 0 to 180. */
    angle: number;

    /**
     * The attitude at a film second, at rest outside the turn.
     *
     * @param t Film seconds.
     * @returns A fresh state.
     */
    at: (t: number) => IState;
  }

  /**
   * Turns a body between two attitudes about one fixed axis, from rest to rest
   * and within its limits.
   *
   * It takes the shorter way round. The angle runs on the jerk-limited profile
   * of `AutoMovieEngineMotionProfile`. No refusal.
   *
   * Follows the eigenaxis rotation of Wie 2008, Space Vehicle Dynamics and
   * Control, section 7.3.
   *
   * @param props The two attitudes, the start and the limits.
   * @returns The prepared turn.
   */
  export function prepareSlew(props: ISlew): ReturnType<typeof attitudePrepareSlew> {
    return attitudePrepareSlew(props);
  }

  /** Rotations held to a greatest turning speed over a window. */
  export interface ILimit {
    /**
     * The asked rotations at a film second, one per joint, always in the same
     * order.
     */
    rotations: (t: number) => readonly IAutoMovieQuaternion[];

    /** Each joint's greatest turning speed, degrees per second, positive. */
    speeds: readonly number[];

    /** The film second the limit begins; the asked rotations hold there. */
    start: number;

    /** The film second the limit ends, after `start`. */
    end: number;

    /** Seconds between the limited keys; 1/240 when absent. */
    step?: number;
  }

  /** A limited set of joints. */
  export interface ILimited {
    /**
     * The limited rotations at a film second, in the joints' order.
     *
     * @param t Film seconds. Before `start` and after `end`, reads the asked
     *   rotations.
     * @returns Fresh unit quaternions.
     */
    at: (t: number) => IAutoMovieQuaternion[];

    /** Each joint's greatest lag behind its asked rotation, degrees. */
    lag: readonly number[];

    /**
     * Each joint's remaining lag at `end`, degrees. A positive value
     * measures the jump to a continuous requested path after the window.
     */
    remaining: readonly number[];
  }

  /**
   * Caps each joint's speed on a window of prepared shortest arcs.
   *
   * Each key advances toward its sampled requested rotation by at most the
   * cap times the key spacing. Constant-speed arcs give the same cap between
   * keys. Lag is measured at keys. The window includes both endpoint values.
   *
   * Follows Godot's `LimitAngularVelocityModifier3D` (Godot 7c97c297793c,
   * `scene/3d/limit_angular_velocity_modifier_3d.cpp`,
   * `LimitAngularVelocityModifier3D::_process_modification` (MIT).
   *
   * @param props The asked rotations, their caps and the window.
   * @returns The limited rotations and each joint's lag.
   */
  export function prepareLimit(props: ILimit): ILimited {
    return attitudePrepareLimit(props);
  }
}
