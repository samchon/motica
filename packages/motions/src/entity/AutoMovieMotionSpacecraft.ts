import {
  AutoMovieEngineMotionAttitude,
  AutoMovieEngineMotionOrbit,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  dock as dockImplementation,
  land as landImplementation,
  launch as launchImplementation,
  orbitFromState as orbitFromStateImplementation,
  orbit as orbitImplementation,
  slew as slewImplementation,
} from "../internal/nonhuman-transport/spacecraft";

/** Spacecraft action templates for launches, orbital shots, landings and docking. */
export namespace AutoMovieMotionSpacecraft {
  /** A spacecraft model and its scene's central-body orbit. */
  export interface IOrbit<Link extends string> {
    /** The model with its rig origin at the position described by the orbit. */
    entity: IAutoMovieEntity<Link>;

    /** Elements about the world origin at the authored film second. */
    course: AutoMovieEngineMotionOrbit.IOrbit;
  }

  /** An orbital coast described by the craft's state at entry. */
  export interface IStateOrbit<
    Link extends string,
  > extends Omit<IOrbit<Link>, "course"> {
    /** The film second when the entry state holds. */
    epoch: number;

    /** The central body's positive gravitational parameter, in m³/s². */
    mu: number;

    /** World position from the central body and velocity at `epoch`, with nonzero angular momentum. */
    state: AutoMovieEngineMotionOrbit.IState;
  }

  /** A spacecraft model and its staged ascent from a world pad. */
  export interface ILaunch<Link extends string> {
    /** The craft whose root follows the ascent, with local +Y along thrust. */
    entity: IAutoMovieEntity<Link>;

    /** The launch pad, film clock, stages and pitch-over. */
    course: AutoMovieEngineMotionOrbit.IAscent;
  }

  /** A spacecraft model and its powered landing onto a world pad. */
  export interface ILanding<Link extends string> {
    /** The craft whose root follows the landing, with local +Y along thrust. */
    entity: IAutoMovieEntity<Link>;

    /** The entry state, burn limits and authored touchdown. */
    course: AutoMovieEngineMotionOrbit.ILanding;
  }

  /** A spacecraft turning in place between two authored attitudes. */
  export interface ISlew<Link extends string> {
    /** The craft with its rig origin at the centre of the turn. */
    entity: IAutoMovieEntity<Link>;

    /** The fixed world position of the rig origin, in metres. */
    position: IAutoMovieVector3;

    /** The film start, endpoint orientations and angular drive limits. */
    turn: AutoMovieEngineMotionAttitude.ISlew;
  }

  /** An approaching model and the target station's local docking course. */
  export interface IDock<Link extends string> {
    /** The approaching model, with its docking point at its rig origin. */
    entity: IAutoMovieEntity<Link>;

    /** The port and approach in the target-local orbital frame. */
    course: AutoMovieEngineMotionOrbit.IDocking;
  }

  /** The displayed root plan or the available entry with the original course findings. */
  export type IResult<Link extends string> = IAutoMovieResult<IAutoMovieMotionEntityPlan<Link> | null, IError>;

  /** The course constraint diagnosed by the orbit or transfer kernel. */
  export type IError = IAutoMovieEngineKernelError<AutoMovieEngineMotionOrbit.RefusalKind>;

  /**
   * Stage a craft coasting in a central-body orbit.
   *
   * Place the central body at the world origin. Model the craft with +Z
   * forward and +Y normal to the orbital plane. Reads before the epoch hold
   * the first frame. Use `periapsis1` and `apoapsis1`, where present, to cue
   * the shot from the same clock as the visible craft.
   *
   * @param props The craft and the authored orbit.
   * @returns The entity plan or the orbit kernel's refusal.
   * @see AutoMovieEngineMotionOrbit.prepare
   */
  export function orbit<Link extends string>(props: IOrbit<Link>): IResult<Link> {
    return orbitImplementation<Link>(props);
  }

  /**
   * Stage an orbital coast from an authored position and velocity.
   *
   * Use it to begin a shot at the state after a separately staged burn.
   * The coast begins at `epoch`, with the apsis cues of the resulting orbit.
   *
   * @param props The craft, central-body gravity and orbital entry state.
   * @returns The coast or the element conversion or orbit refusal.
   * @see AutoMovieEngineMotionOrbit.prepareElements
   */
  export function orbitFromState<Link extends string>(
    props: IStateOrbit<Link>,
  ): IResult<Link> {
    return orbitFromStateImplementation<Link>(props);
  }

  /**
   * Stage a launch and gravity turn from a level pad.
   *
   * The rig starts at the pad, with local +Y along thrust. Ignition, pitch,
   * burnouts and separations retain their film seconds. The exact cutoff
   * retains its outgoing rate for the next shot. Rig joints stay at rest.
   *
   * @param props The craft and authored ascent.
   * @returns The ascent plan, or the held pad pose and the ascent kernel's findings.
   * @see AutoMovieEngineMotionOrbit.ascend
   */
  export function launch<Link extends string>(
    props: ILaunch<Link>,
  ): IResult<Link> {
    return launchImplementation<Link>(props);
  }

  /**
   * Stage a powered descent to an authored landing pad.
   *
   * The rig's origin reaches the pad at `touchdown`, with local +Y along
   * thrust. The plan publishes `ignition` and `touchdown` on the film clock
   * and holds the endpoint pose after touchdown. Rig joints remain at rest.
   *
   * @param props The craft, descent and landing pad.
   * @returns The entity plan or the kernel's time, clearance or burn refusal.
   * @see AutoMovieEngineMotionOrbit.land
   */
  export function land<Link extends string>(props: ILanding<Link>): IResult<Link> {
    return landImplementation<Link>(props);
  }

  /**
   * Turn a spacecraft in place between two attitudes at rest.
   *
   * The root's position and rig joints stay fixed. `slewStart` and
   * `slewEnd` mark the engine's bounded turn on the film clock.
   *
   * @param props The craft, fixed world position and authored turn.
   * @returns The entity plan with its angular rate and endpoint holds, or the finding on the drive limits.
   * @see AutoMovieEngineMotionAttitude.prepareSlew
   */
  export function slew<Link extends string>(
    props: ISlew<Link>,
  ): ReturnType<typeof slewImplementation<Link>> {
    return slewImplementation<Link>(props);
  }

  /**
   * Stage a local docking approach to a station's port.
   *
   * Set the scene axes to the target's co-moving frame, with +Y radial
   * and +Z prograde. The plan publishes `corridor` and `contact` on the
   * film clock and holds its final pose after contact. Stage clearance
   * on the approach before corridor entry.
   *
   * @param props The approaching craft and the authored docking course.
   * @returns The approach, or the available entry and docking kernel's findings.
   * @see AutoMovieEngineMotionOrbit.dock
   */
  export function dock<Link extends string>(props: IDock<Link>): IResult<Link> {
    return dockImplementation<Link>(props);
  }
}
