import {
  AutoMovieEngineMotionRotorcraft,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieConstraintError,
  IAutoMovieMotionEntityPlan,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  autorotate as autorotateImplementation,
  flight as flightImplementation,
} from "../internal/nonhuman-transport/rotorcraft";

/** Rotorcraft actions with articulated blades. */
export namespace AutoMovieMotionRotorcraft {
  /** One rotor and the rig link that displays its blades. */
  export interface IRotor<
    Link extends string,
  >
    extends AutoMovieEngineMotionRotorcraft.IRotor {
    /** A distinct continuous joint with a +Y spin axis in the body frame. */
    link: Link;
  }

  /** A quadrotor course with its blades named in kernel order. */
  export interface ICourse<
    Link extends string,
  > extends Omit<AutoMovieEngineMotionRotorcraft.IProps, "rotors"> {
    /** Four matched rotors, each bound to its own continuous rig joint. */
    rotors: readonly IRotor<Link>[];
  }

  /** A quadrotor rig and its local course placed on the film clock. */
  export interface IFlight<Link extends string> {
    /** The craft with +Y up and +Z forward and independent blade joints. */
    entity: IAutoMovieEntity<Link>;

    /** The film second corresponding to local second zero. */
    start: number;

    /** The waypoints, craft limits and rotor bindings. */
    course: ICourse<NoInfer<Link>>;
  }

  /** The entity pose plan, including available playback alongside a refusal. */
  export type IResult<Link extends string> = IAutoMovieResult<IAutoMovieMotionEntityPlan<Link> | null, IError>;

  /** Findings from the flight kernel or the displayed blade binding. */
  export type IError =
    | IAutoMovieEngineKernelError<AutoMovieEngineMotionRotorcraft.RefusalKind>
    | IBindingError;

  /** A single-rotor craft descending on the authored film clock. */
  export interface IAutorotation<Link extends string> {
    /** The craft with +Y along its rotor shaft at rest. */
    entity: IAutoMovieEntity<Link>;

    /** The independent continuous blade link turning about body +Y. */
    rotor: NoInfer<Link>;

    /** The entry and the flare, cushion and touchdown keys in film seconds. */
    descent: AutoMovieEngineMotionRotorcraft.IAutorotation;
  }

  /** A missing or incompatible rotor link. */
  export interface IBindingError extends IAutoMovieConstraintError {
    /** The origin of the refusal. */
    readonly cause: "rotorBinding";

    /** The authored blade channel. */
    readonly axis: "rotor";
  }

  /**
   * Stage a quadrotor hover or one constant-acceleration flight arc.
   *
   * Use repeated positions for a hover. A moving arc needs both endpoint
   * velocities and every waypoint must lie on the same arc. One heading
   * applies throughout. The prepared blade angles become unwrapped joint
   * travels in degrees. Both the body and blades hold their endpoint poses
   * outside the plan. `waypoint1` and later cues are shifted to film seconds.
   *
   * @see {@link https://github.com/RobotLocomotion/drake/blob/a09e1934c7efe9350ce61edb978375f6c9386862/examples/quadrotor/quadrotor_plant.cc | Drake quadrotor plant used by the engine kernel}
   * @param props The rig, film start and local flight course.
   * @returns The body and blade pose plan, or the available entry and kernel findings
   *   for waypoint timing or geometry, tilt, thrust or rotor configuration.
   */
  export function flight<Link extends string>(
    props: IFlight<Link>,
  ): IResult<Link> {
    return flightImplementation<Link>(props);
  }

  /**
   * Stage a single-rotor helicopter's authored autorotation descent.
   *
   * The body and rotor share the `entry`, `flare`, `cushion` and `touchdown`
   * seconds. The rotor starts at its rig rest angle and accumulates signed
   * blade travel through the descent. The final pose holds after touchdown.
   *
   * @param props The rig, blade link and film-clock descent keys.
   * @returns The entity plan, including any available descent or held entry on refusal.
   * @see {@link AutoMovieEngineMotionRotorcraft.autorotate} for trajectory and rotor admission.
   * @see {@link https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/helicopter_flying_handbook/hfh_ch11.pdf#page=4 | FAA Helicopter Flying Handbook, chapter 11}
   */
  export function autorotate<Link extends string>(
    props: IAutorotation<Link>,
  ): IResult<Link> {
    return autorotateImplementation<Link>(props);
  }
}
