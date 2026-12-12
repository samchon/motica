import type { IAutoMovieEntity } from "../entity/IAutoMovieEntity";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionEntityPlan } from "./IAutoMovieMotionEntityPlan";
import type { IAutoMovieMotionProfile } from "./IAutoMovieMotionProfile";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";

/**
 * Data contracts of the fixture laws (`AutoMovieMotionFixture`): a running
 * escalator or moving walkway, a pumped swing, a rocked seesaw, a pushed
 * turntable, and an elevator's trips.
 *
 * A fixture stays where it is installed; its plan moves its links. Every length
 * is metres, every angle degrees and every second a film second, in the
 * fixture's frame, `+Y` up and `+Z` forward.
 */
export namespace IAutoMovieMotionFixture {
  /**
   * A conveyor fixture: an escalator's step band or a moving walkway's pallet
   * band, running at a constant rated speed, with handrails coupled to it.
   */
  export interface IConveyorProps<Link extends string = string> {
    /** The fixture's entity. */
    entity: IAutoMovieEntity<Link>;

    /** Its world placement. */
    placement: IAutoMovieRigidTransform;

    /** What it is, which sets the rated speed's bound. */
    kind: "escalator" | "walkway";

    /**
     * The band's closed path in the fixture's frame through the treads' top
     * centres, in the running direction `up` (or `forward`) runs: station 0 at
     * the lower (or near) comb, the working run first and the return run after
     * it. Round a transition curve by its arc's vertices.
     */
    path: IAutoMovieVector3[];

    /**
     * The prismatic link that carries the working run's straight as one rigid
     * frame, its axis along the incline (or the walkway): its value is the
     * band's travel.
     */
    band: Link;

    /**
     * The inclination of the working run, degrees from level; nonnegative.
     *
     * @minimum 0
     */
    incline: number;

    /**
     * The step or pallet pitch along the band, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    pitch: number;

    /**
     * The rated band speed, metres per second; positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /** Whether the band runs the path's way (`1`) or against it (`-1`). */
    direction: 1 | -1;

    /**
     * The film second at which each station holds the tread named by it; the
     * band runs before and after it alike.
     */
    epoch: number;

    /** The handrails; none when absent. */
    rails?: IRail[];
  }

  /**
   * A handrail: the moving rail above the tread under it, at the band's speed
   * as EN 115-1 couples them.
   */
  export interface IRail {
    /** Its name, unique among the rails. */
    name: string;

    /**
     * Its centre's lateral offset from the band's centreline, metres, `+X`
     * left.
     */
    offset: number;

    /** Its height above the tread's top centre, metres. */
    height: number;
  }

  /** The installed conveyor and any prepared band. */
  export interface IConveyor<Link extends string = string> {
    /** The band plan with its tread cycle, or the held installed fixture. */
    plan: IAutoMovieMotionEntityPlan<Link>;

    /** Tread and rail access when the conveyor could run. */
    band: IConveyorBand | null;
  }

  /** Time readers for an admitted conveyor band. */
  export interface IConveyorBand {
    /**
     * The level tread that holds a station at the epoch, at a film second.
     *
     * @param station Metres along the path from its first vertex at the epoch.
     * @returns The tread's level top-centre frame in world metres, by film second.
     */
    tread(station: number): (t: number) => IAutoMovieRigidTransform;

    /**
     * A handrail's point above the tread that holds a station at the epoch, at
     * a film second.
     *
     * @param rail The rail's name.
     * @returns The station selector in metres along the path at the epoch,
     *   returning the level frame in world metres by film second, or the
     *   missing rail and available names.
     */
    rail(
      rail: string,
    ): IAutoMovieResult<IConveyorBand["tread"], IAutoMovieMotionError, null>;
  }

  /**
   * A playground swing pumped by its rider: half swings between turning points,
   * each pumped one widening its amplitude by a fixed increment (Wirkus, Rand
   * and Ruina, How to pump a swing, College Math. J. 29:266, 1998).
   */
  export interface ISwingProps<Link extends string = string> {
    /** The swing frame's entity. */
    entity: IAutoMovieEntity<Link>;

    /** Its world placement. */
    placement: IAutoMovieRigidTransform;

    /**
     * The revolute link the seat hangs on: its value is the swing angle,
     * positive toward the frame's `+Z`.
     */
    hanger: Link;

    /**
     * Pivot to the seated centre of mass, metres; positive.
     *
     * @exclusiveMinimum 0
     */
    length: number;

    /** The swing angle at the first turning point, degrees, in `(−60, 60)`. */
    start: number;

    /** The film second of the first turning point. */
    epoch: number;

    /**
     * Half swings after it; a nonnegative integer.
     *
     * @minimum 0
     */
    halves: number;

    /** The first half swings pumped; at most `halves`. */
    pumps: number;

    /**
     * The amplitude each pumped half swing adds, degrees, in `[0, 15)`.
     *
     * @minimum 0
     * @exclusiveMaximum 15
     */
    increment: number;
  }

  /**
   * A seesaw rocked by its riders' push-offs: the beam is held level while the
   * riders sit, is let go so its front end drops to the ground, and each
   * push-off drives the low end up until the other end lands.
   */
  export interface ISeesawProps<Link extends string = string> {
    /** The seesaw's entity. */
    entity: IAutoMovieEntity<Link>;

    /** Its world placement. */
    placement: IAutoMovieRigidTransform;

    /**
     * The revolute link the beam turns on: its value is the beam's angle,
     * degrees, positive lowering the front end.
     */
    beam: Link;

    /**
     * The beam's angle with an end on the ground, degrees, in `(0, 90)`: the
     * angle whose sine is the pivot height over half the beam. The beam's joint
     * must admit both this angle and its negative.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 90
     */
    limit: number;

    /**
     * The film second the beam, held level while the riders sit, is let go; its
     * front end then drops to the ground over one rock.
     */
    settle: number;

    /**
     * Seconds one rock from end to end takes; positive.
     *
     * @exclusiveMinimum 0
     */
    rock: number;

    /**
     * Film seconds of the push-offs, ascending, each at least one rock after
     * the previous push-off or the release; the first raises the front end.
     */
    pushes: number[];
  }

  /**
   * A turntable pushed round and let go, such as a playground roundabout: the
   * disc follows the pusher's angle until the release, then coasts at the
   * angular speed it had there.
   */
  export interface ITurntableProps<Link extends string = string> {
    /** The turntable's entity. */
    entity: IAutoMovieEntity<Link>;

    /** Its world placement. */
    placement: IAutoMovieRigidTransform;

    /**
     * The continuous link the disc turns on. Its value is the disc's unwrapped
     * angle in degrees about the link's axis.
     */
    spindle: Link;

    /**
     * The angle the pusher drives the disc through while holding it, degrees: a
     * profile of film seconds, such as a minimum-jerk run-up.
     */
    push: IAutoMovieMotionProfile;

    /**
     * The film second the pusher lets go, within the push's span; the disc then
     * coasts at the push's angular speed there. Bearing friction over a take's
     * few seconds is neglected.
     */
    release: number;
  }

  /** An elevator: a car on a hoistway and its doors, driven by trips. */
  export interface IElevatorProps<Link extends string = string> {
    /** The elevator's entity. */
    entity: IAutoMovieEntity<Link>;

    /** Its world placement. */
    placement: IAutoMovieRigidTransform;

    /** The car's prismatic link along `+Y`: its value is the car's height. */
    car: Link;

    /** The car's height at each landing, metres, in landing order. */
    landings: number[];

    /** The landing the car stands at, its doors shut, before the first trip. */
    landing: number;

    /**
     * The car's ride: the rated speed, acceleration and jerk its seven-segment
     * S-curve is capped by (Biagiotti and Melchiorri 2008, section 3.4).
     */
    rated: IRated;

    /** The doors; none when absent. */
    doors?: IDoor<Link>[];

    /**
     * Seconds the doors take to open or to shut; positive.
     *
     * @exclusiveMinimum 0
     */
    doorDuration: number;

    /** The trips, in film-second order. */
    trips: ITrip[];
  }

  /** An elevator car's rated limits. */
  export interface IRated {
    /**
     * Metres per second; positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /**
     * Metres per second squared; positive.
     *
     * @exclusiveMinimum 0
     */
    acceleration: number;

    /**
     * Metres per second cubed; positive.
     *
     * @exclusiveMinimum 0
     */
    jerk: number;
  }

  /** An elevator door. */
  export interface IDoor<Link extends string = string> {
    /** The door's prismatic or revolute link. */
    link: Link;

    /** Its value open; 0 is shut. */
    open: number;
  }

  /**
   * One trip: at `start` the doors shut, the car rides to `to` and the doors
   * open there, staying open until the next trip.
   */
  export interface ITrip {
    /** The landing ridden to, an index into `landings`. */
    to: number;

    /**
     * The film second the doors begin to shut; no earlier than the previous
     * trip's doors are fully open.
     */
    start: number;
  }

  /** Available fixture playback, including the held entry or an admitted prefix on failure. */
  export type IResult<Link extends string = string> = IAutoMovieResult<IAutoMovieMotionEntityPlan<Link>, IAutoMovieMotionError>;

  /** A running band, or the known fixture pose with the originating findings. */
  export type IConveyorResult<Link extends string = string> = IAutoMovieResult<
    IConveyor<Link>,
    IAutoMovieMotionError | IAutoMovieConstraintError
  >;
}
