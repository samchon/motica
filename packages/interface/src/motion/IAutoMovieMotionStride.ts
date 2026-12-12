import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionCycle } from "./IAutoMovieMotionCycle";
import type { IAutoMovieMotionGround } from "./IAutoMovieMotionGround";

/**
 * Data and callback contracts of one limb's stride plan: where and when a foot,
 * hoof or paw is planted on the ground and how it swings between plants, for
 * any legged entity.
 *
 * `AutoMovieEngineMotionStride.preparePlan` reads them for a steady gait: a stance is
 * a window of the limb's cycle set by its touchdown phase and duty factor, the
 * two variables of Hildebrand's gait diagram (Hildebrand 1965).
 * `AutoMovieEngineMotionStride.preparePlace` reads stances given as windows of film
 * seconds instead, for a limb whose touchdown and duty change from stride to
 * stride, such as across a change of gait or at a square halt. Either way the
 * nominal plant is the neutral point of Raibert's foot placement (Raibert
 * 1986), where the limb's mount is at the middle of the stance. The leg's
 * `range` can move the plant and `foothold` can fit the sole to the terrain.
 */
export namespace IAutoMovieMotionStride {
  /** One limb's stride to plan. */
  export interface IProps {
    /**
     * The world frame the limb is mounted on at a film second, such as a trunk
     * or a pelvis; its `+Z` is forward and its `+Y` is up.
     */
    carrier: (t: number) => IAutoMovieTransform;

    /**
     * The point in the carrier's frame that the foot is planted under, metres,
     * such as the hip or shoulder's projection with the stance width. Its
     * height is ignored: the plant lies on the ground.
     */
    mount: IAutoMovieVector3;

    /**
     * The gait's planned cycle, one turn per stride, whose continuous `turns`
     * and inverse `when` time the stances.
     */
    cycle: IAutoMovieMotionCycle.IPlanned;

    /**
     * The limb's row of the cycle's Hildebrand footfall table: its touchdown
     * share in `[0, 1)` and its duty factor in `(0, 1)`, the share of the cycle
     * the foot is planted; above 0.5 is a walk (Hildebrand 1965).
     */
    footfall: IAutoMovieMotionCycle.IFootfall;

    /**
     * The swing's apex height above the line between plants, metres;
     * nonnegative.
     *
     * @minimum 0
     */
    lift: number;

    /** The ground the foot is planted on; level at `y = 0` when absent. */
    ground?: IAutoMovieMotionGround;

    /**
     * The box the leg reaches the foot within, to keep each stance's foot
     * inside; unbounded when absent.
     */
    range?: IAutoMovieMotionStride.IRange;

    /** Fit each sole to holding terrain near the gait's plant. */
    foothold?: IAutoMovieMotionStride.IFootholdSearch;

    /** The first film second the plan covers. */
    start: number;

    /** The last film second the plan covers; not before `start`. */
    end: number;
  }

  /**
   * One limb's stances given as windows, to plant and swing the foot between:
   * what `AutoMovieEngineMotionStride.preparePlace` reads.
   */
  export interface IPlace {
    /**
     * The world frame the limb is mounted on at a film second, such as a trunk
     * or a pelvis; its `+Z` is forward and its `+Y` is up.
     */
    carrier: (t: number) => IAutoMovieTransform;

    /**
     * The point in the carrier's frame that the foot is planted under, metres,
     * such as the hip or shoulder's projection with the stance width. Its
     * height is ignored: the plant lies on the ground.
     */
    mount: IAutoMovieVector3;

    /**
     * The stances in time order, at least one, each starting no earlier than
     * the one before ends: a legged law's stances for this limb.
     */
    stances: readonly IAutoMovieMotionStride.IWindow[];

    /**
     * The swing's apex height above the line between plants, metres;
     * nonnegative.
     *
     * @minimum 0
     */
    lift: number;

    /** The ground the foot is planted on; level at `y = 0` when absent. */
    ground?: IAutoMovieMotionGround;

    /**
     * The box the leg reaches the foot within, to keep each stance's foot
     * inside; unbounded when absent.
     */
    range?: IAutoMovieMotionStride.IRange;

    /** Fit each sole to holding terrain near the gait's plant. */
    foothold?: IAutoMovieMotionStride.IFootholdSearch;

    /** The first film second the plan covers. */
    start: number;

    /** The last film second the plan covers; not before `start`. */
    end: number;
  }

  /**
   * The foot's range of motion in the carrier's frame: a box about its nominal
   * stance, as towr's `KinematicModel` declares one for each foot (ethz-adrl/towr
   * d6c6787, `towr/include/towr/models/kinematic_model.h`). Heights are ignored:
   * the plant lies on the ground.
   */
  export interface IRange {
    /** The box's centre in the carrier's frame, metres. */
    nominal: IAutoMovieVector3;

    /**
     * The farthest the foot may lie from the centre along each axis of the
     * carrier's frame, metres; nonnegative.
     */
    deviation: IAutoMovieVector3;
  }

  /**
   * Find the closest sampled site where the sole holds within the leg's
   * range. The search tests the gait's plant first, then grid sites in order
   * of distance, breaking ties by increasing world x then z. Supplied ground
   * must report an upward normal at a usable site. Each stance tests at most
   * 4,096 sites including the gait's plant. If sites remain when that budget
   * runs out, preparation reports the search as unresolved.
   */
  export interface IFootholdSearch {
    /** The sole's points in its frame, metres, +Y up, at least three. */
    sole: readonly IAutoMovieVector3[];

    /**
     * Maximum horizontal relocation from the gait's plant, in metres. Give a
     * finite nonnegative distance. Zero admits only the gait's plant.
     */
    radius: number;

    /**
     * Target minimum spacing between grid sites, in metres. Give a finite
     * distance of at least 0.001 m, the default. The grid divides the radius
     * into as many whole intervals of at least this length as fit, with one
     * interval when the radius is shorter. This controls site sampling.
     *
     * @minimum 0.001
     */
    spacing?: number;

    /** The steepest slope planted on, degrees; 45 when absent. */
    slope?: number;

    /** The greatest gap under a sole point, metres; the film's when absent. */
    gap?: number;
  }

  /** A stance's window of film seconds. */
  export interface IWindow {
    /** The touchdown, film seconds. */
    start: number;

    /**
     * The lift-off, film seconds, not before `start`; `Infinity` for a foot
     * that stays planted.
     */
    end: number;
  }

  /** One planted window of the foot. */
  export interface IStance {
    /**
     * The stance's index: for `plan` its cycle index, touching down at turns
     * `index + touchdown`; for `place` its position among the given windows.
     */
    index: number;

    /** The touchdown, film seconds. */
    start: number;

    /**
     * The lift-off, film seconds; `Infinity` when the cycle stops before it, so
     * the foot stays planted.
     */
    end: number;

    /**
     * The plant, world metres: the mount's plan position at the stance's middle
     * second, on the ground. A stance that never ends takes the middle of its
     * part inside the planned window. A `range` can move it into the leg's box.
     * A `foothold` can move it to nearby terrain that supports the sole.
     */
    position: IAutoMovieVector3;

    /** The world support normal from the sole fit or paired ground lookup. */
    normal?: IAutoMovieVector3 | null;

    /**
     * The foot's heading, degrees about world `+Y` from `+Z` toward `+X`: the
     * carrier's heading at the stance's middle second.
     */
    heading: number;
  }

  /** The foot at one film second. */
  export interface IFoot {
    /** The foot's position, world metres. */
    position: IAutoMovieVector3;

    /** Its heading, degrees about world `+Y` from `+Z` toward `+X`. */
    heading: number;

    /** Whether it is planted. */
    planted: boolean;

    /**
     * The stance it is planted in, or for a swinging foot the stance it left;
     * an index into `IPlan.stances`.
     */
    stance: number;

    /** The swing's progress, 0 at lift-off to 1 at touchdown; 0 while planted. */
    swing: number;
  }

  /** A planned stride. */
  export interface IPlan {
    /**
     * Every stance that overlaps the planned window or bounds a swing inside
     * it, in time order.
     */
    stances: IStance[];

    /**
     * The foot at a film second, clamped to the planned window; the same for
     * repeated, shuffled and any-rate reads.
     */
    sample: (t: number) => IFoot;
  }

  /** A prepared stride plan or its authored constraints. */
  export type IResult =
    IAutoMovieResult<IPlan, IAutoMovieConstraintError, null>;
}
