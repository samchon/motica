import type { IAutoMovieEntity } from "../entity/IAutoMovieEntity";
import type { IAutoMovieVehicle } from "../entity/IAutoMovieVehicle";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieErrorRange } from "../errors/IAutoMovieErrorRange";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionEntityPlan } from "./IAutoMovieMotionEntityPlan";
import type { IAutoMovieMotionEntityReader } from "./IAutoMovieMotionEntityReader";
import type { IAutoMovieMotionGround } from "./IAutoMovieMotionGround";
import type { IAutoMovieMotionTrajectory } from "./IAutoMovieMotionTrajectory";

/**
 * Data and callback contracts of a vehicle's planned ride: what
 * `AutoMovieMotionVehicle.drive` reads and returns.
 *
 * A ride is the vehicle entity's pose as a pure function of film seconds: its
 * root on the trajectory, leaned, sprung or floated as its sheet says, and every
 * named link's value (steering column, road wheels' steer and spin, struts,
 * pedals, crank, fork, oars). It publishes each wheel's spin, a chain drive's
 * crank and a hull's stroke as cycles, and the trajectory's instants with the
 * crank's top dead centres and the oars' catches, so a driver's, rider's or
 * rower's law phase-locks to them instead of re-deriving them.
 */
export namespace IAutoMovieMotionVehicleDrive {
  /** A vehicle driven along a trajectory. */
  export interface IProps<Link extends string = string> {
    /** The vehicle's entity: its rig names every link the sheet names. */
    entity: IAutoMovieEntity<Link>;

    /** The vehicle's kinematic sheet. */
    vehicle: IAutoMovieVehicle<Link>;

    /** The planned trajectory the root follows (`AutoMovieEngineMotionTrajectoryPlanner.plan`). */
    trajectory: IAutoMovieMotionTrajectory.IPlan;

    /**
     * The surface under the vehicle at a film second: the road a ground fit
     * sets the tyres and struts on, or the water a hull floats on, such as a
     * sea sampled at that second. The trajectory's own height when absent.
     *
     * @param t Film seconds.
     * @returns The surface then.
     */
    surface?: (t: number) => IAutoMovieMotionGround;

    /**
     * Stretches a chain drive freewheels, in trajectory metres, increasing and not
     * overlapping, such as a coast or a stretch the bicycle is wheeled by hand:
     * the crank holds through each. None when absent.
     */
    coasts?: readonly ICoast[];

    /**
     * Stretches an `ackermann` vehicle drifts or skids along, increasing and
     * not overlapping; none when absent.
     *
     * Each stretch starts at `from` and excludes `to`, in metres along the
     * trajectory. The handbrake holds rear wheel rotation through the stretch.
     */
    slips?: readonly ISlip[];

    /**
     * The rider's preferred pedalling cadence, revolutions a minute; positive.
     * A chain drive with several gears is shifted to the gear whose cadence is
     * nearest it. 80 when absent: the cadence active recreational cyclists
     * choose, against above 90 for professionals (Mater, Clos and Lepers,
     * Effect of Cycling Cadence on Neuromuscular Function: A Systematic Review,
     * 2021, https://pmc.ncbi.nlm.nih.gov/articles/PMC8345521/).
     *
     * @exclusiveMinimum 0
     */
    cadence?: number;
  }

  /**
   * A towed vehicle drawn by another entity: a cart behind a horse, a trailer
   * behind a car, a limber behind a team. Its coupling follows a site of the
   * leader, and its wheels roll without slipping sideways, so it trails along
   * the leader's path as a tractrix (`AutoMovieMotionVehicle.tow`).
   *
   * @example
   *   const towed = AutoMovieMotionVehicle.tow({
   *     entity: AutoMovieEngineEntity.fromModel(cart),
   *     vehicle: AutoMovieArchetypeCart.towed(cart),
   *     leader: AutoMovieEngineEntity.prepareReader(horse.plan),
   *     site: "hitch",
   *     start: 0,
   *     end: 12,
   *   });
   */
  export interface ITowProps<Link extends string = string> {
    /** The towed vehicle's entity: its rig names every link the sheet names. */
    entity: IAutoMovieEntity<Link>;

    /** The towed vehicle's sheet. */
    vehicle: IAutoMovieVehicle.ITowed<Link>;

    /**
     * The entity that draws it, read at film seconds, such as a horse's or a
     * car's planned entity (`AutoMovieEngineEntity.prepareReader`). Its root's origin
     * stands on the ground the towed wheels roll on.
     */
    leader: IAutoMovieMotionEntityReader;

    /**
     * The leader's site the coupling follows, such as the hitch of a car or the
     * end of a horse's shafts or traces.
     */
    site: string;

    /**
     * The film second the tow begins: the towed vehicle starts straight behind
     * the leader, its drawbar along the leader's heading then.
     */
    start: number;

    /** The film second the tow ends, after `start`; it holds its last pose after. */
    end: number;
  }

  /** A stretch an `ackermann` vehicle slides along. */
  export interface ISlip {
    /**
     * Where it begins, trajectory metres from the start; nonnegative.
     *
     * @minimum 0
     */
    from: number;

    /** Where it ends, after `from`. */
    to: number;

    /** The body's angle from the path at its greatest, degrees, left positive. */
    angle: number;

    /** Metres the angle takes to grow and to fade, not negative. */
    ramp: number;

    /** Whether the handbrake locks the rear wheels; false when absent. */
    handbrake?: boolean;

    /**
     * The tyres' friction, dimensionless, positive.
     *
     * @exclusiveMinimum 0
     */
    friction: number;

    /**
     * The slip angle a tyre's side force peaks at, degrees, positive.
     *
     * @exclusiveMinimum 0
     */
    peak: number;

    /**
     * From the front axle to the centre of mass, metres, positive.
     *
     * @exclusiveMinimum 0
     */
    front: number;
  }

  /** A freewheeling stretch of the trajectory. */
  export interface ICoast {
    /**
     * Where it begins, trajectory metres from the start; nonnegative.
     *
     * @minimum 0
     */
    from: number;

    /** Where it ends, trajectory metres from the start; after `from`. */
    to: number;
  }

  /** A planned ride or why it cannot be made. */
  export type IResult<Link extends string = string> = IAutoMovieResult<
    IAutoMovieMotionEntityPlan<Link>,
    IError,
    null
  >;

  /** A named vehicle constraint with an admissible repair range when available. */
  export interface IError extends IAutoMovieConstraintError {
    /** The values that satisfy the constraint, if a numeric range is known. */
    readonly feasible: IAutoMovieErrorRange | null;
  }
}
