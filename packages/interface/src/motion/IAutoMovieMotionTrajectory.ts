import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieErrorRange } from "../errors/IAutoMovieErrorRange";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type {
  IAutoMovieMotionTrajectoryClothoid,
} from "./IAutoMovieMotionTrajectoryClothoid";
import type {
  IAutoMovieMotionTrajectoryStraight,
} from "./IAutoMovieMotionTrajectoryStraight";
import type {
  IAutoMovieMotionTrajectoryTurn,
} from "./IAutoMovieMotionTrajectoryTurn";
import type { IAutoMovieSpeedProfile } from "./IAutoMovieSpeedProfile";

/**
 * The path a moving entity follows and how fast it goes along it, for any
 * entity: a car, a cart, a boat, a ridden or led animal, a crane's trolley.
 *
 * A trajectory of legs (`ITrajectory`) is what an author writes: straight legs,
 * circular turns and clothoids, each optionally climbing at a constant grade or
 * driven in reverse, with speed marks and pauses. A timed trajectory (`ITimed`)
 * passes through points at stated seconds instead. The engine's
 * `AutoMovieEngineMotionTrajectoryPlanner` plans either into the same `IPlan`.
 *
 * Headings are degrees about `+Y`: 0 faces `+Z` and a positive heading turns
 * toward `+X`, the left of someone facing `+Z`, so a positive turn is a left
 * turn. Curvature is signed in one over metres, positive where the path bends
 * to the left of the way the entity travels.
 *
 * Curvature is continuous across a clothoid leg, which runs it linearly from
 * the curvature the previous leg ends at to its own. A trajectory's `transition`
 * inserts such easements at every other join where curvature steps, so a
 * steering wheel, a fork or a rider's lean read from the curvature never jumps.
 * An easement's `easement` shape chooses how: a clothoid runs the curvature
 * linearly, so its rate steps at the easement's ends, and a Bloss transition
 * runs it on the cubic `3t² − 2t³` of the easement's share `t`, so its rate is
 * continuous too, rising from 0 and back to 0, as a two-wheeler's lean and
 * countersteer need. The legs' discriminant stays `kind`, as the archetype
 * trajectory this contract came from wrote it.
 */
export namespace IAutoMovieMotionTrajectory {
  /** One leg of a trajectory. */
  export type ILeg =
    | IAutoMovieMotionTrajectoryStraight
    | IAutoMovieMotionTrajectoryTurn
    | IAutoMovieMotionTrajectoryClothoid;

  /**
   * What every leg may carry beside its shape: a grade, a reversed drive and a
   * pause at its end.
   */
  export interface ILegBase {
    /**
     * Metres gained over the leg, negative for a descent; the grade, rise over
     * horizontal run, is constant along the leg, so the root climbs and pitches
     * with it. Absent, the leg is level.
     */
    rise?: number;

    /**
     * Whether the entity goes backward along the leg, its facing kept: a car
     * backing out. Absent, it goes forward.
     */
    reverse?: boolean;

    /**
     * Seconds the entity stands still at the leg's end before it moves on,
     * positive, allowed only where the leg's speed mark is 0 and another leg
     * follows. Absent, it moves on at once.
     */
    pause?: number;
  }

  /**
   * How an easement runs its curvature from `κa` to `κb` over its length `L`,
   * at the share `t = s / L` of it.
   *
   * - `clothoid`: linearly, `κa + (κb − κa) t`, the Euler spiral of road and rail
   *   alignment; its curvature rate steps at both ends.
   * - `bloss`: on the cubic `κa + (κb − κa)(3t² − 2t³)`, Bloss's 1936 railway
   *   transition, whose offset from the tangent is a parabola of the fifth
   *   degree (Autodesk Civil 3D, About Transition Definitions,
   *   https://help.autodesk.com/cloudhelp/2024/ENG/Civil3D-UserGuide/files/GUID-DD7C0EA1-8465-45BA-9A39-FC05106FD822.htm;
   *   AREMA, spiral forms by their curvature derivative,
   *   https://arema.org/files/comm/c17/Milwaukee_22.PDF): its curvature rate is
   *   0 at both ends and continuous, its heading is closed form and its total
   *   turn equals the clothoid's, `(κa + κb) L / 2`.
   */
  export type Easement = "clothoid" | "bloss";

  /** A trajectory of legs: where it starts, its legs and its speeds. */
  export interface ITrajectory {
    /**
     * The discriminator, which an author may leave out: a trajectory of legs, told
     * from a plan (`IPlan.kind`) by it.
     */
    kind?: "trajectory";

    /** Where the root starts, metres on the floor, and its heading, degrees. */
    start: IAutoMovieMotionTrajectory.ITrajectoryStart;

    /** The legs in order, at least one. */
    legs: readonly IAutoMovieMotionTrajectory.ILeg[];

    /**
     * The cruising speed, metres per second, positive: the top speed of a
     * trajectory without speed marks, and of a leg between two stops.
     *
     * @exclusiveMinimum 0
     */
    cruise: number;

    /**
     * The acceleration, metres per second squared, positive; absent for a
     * trajectory that never speeds up, and refused as missing when it does.
     *
     * @exclusiveMinimum 0
     */
    acceleration?: number;

    /**
     * The braking, metres per second squared, positive; absent for a trajectory
     * that never slows, and refused as missing when it does.
     *
     * @exclusiveMinimum 0
     */
    deceleration?: number;

    /**
     * The speed at each leg's end, metres per second, at least 0 (0 for a
     * stop), one per leg; the last is the end speed. Absent, the trajectory is
     * driven at its cruising speed from `startSpeed` to `endSpeed`.
     */
    speeds?: readonly number[];

    /**
     * The speed at the start, metres per second, at least 0: above 0 for an
     * entity already moving when the scene begins. Absent, 0.
     *
     * @minimum 0
     */
    startSpeed?: number;

    /**
     * The speed at the end of a trajectory without speed marks, metres per second,
     * at least 0. Absent, 0.
     *
     * @minimum 0
     */
    endSpeed?: number;

    /**
     * The film second the trajectory begins; before it the entity holds at its
     * start. Absent, 0.
     */
    time?: number;

    /**
     * The length of the clothoid inserted at every join where curvature steps,
     * horizontal metres, positive. Half of it is taken from the end of the leg
     * before the join and half from the start of the leg after, so every leg
     * keeps its length and the trajectory its total heading change; a leg must be
     * at least as long as the halves taken from it. Absent, curvature steps at
     * such joins, as a trajectory planned before clothoids did.
     */
    transition?: number;

    /**
     * How the easements `transition` inserts run their curvature; `clothoid`,
     * linear, when absent, so a trajectory written before the choice plans to the
     * same states.
     */
    easement?: IAutoMovieMotionTrajectory.Easement;

    /**
     * The greatest jerk, metres per second cubed, positive. Each change of
     * acceleration then ramps linearly over the window `τ = Δa / jerk`, `Δa`
     * the trajectory's greatest step of acceleration: the speed profile's distance
     * is averaged over the trailing `τ`, the moving-average FIR filter of
     * jerk-limited trajectory generation (Besset and Béarée, Control
     * Engineering Practice 66:169-180, 2017), which keeps every distance, so
     * acceleration is continuous and the entity comes to rest `τ` later. The
     * trajectory must start and end at rest, and every pause must last at least
     * `τ`. Absent, acceleration steps between the profile's phases.
     */
    jerk?: number;
  }

  /** Where a trajectory starts: its root on the floor and its heading. */
  export interface ITrajectoryStart {
    /** X, metres. */
    x: number;

    /** Z, metres. */
    z: number;

    /** The heading, degrees. */
    heading: number;
  }

  /** One sample of a timed trajectory: where the root is at a film second. */
  export interface ISample {
    /** The film second. */
    time: number;

    /** The root's X, metres. */
    x: number;

    /** The root's height, metres; 0 when absent. */
    y?: number;

    /** The root's Z, metres. */
    z: number;
  }

  /**
   * A trajectory timed by samples: the entity passes through each sample's point at
   * its second, on a monotone-limited cubic Hermite path.
   */
  export interface ITimed {
    /** The discriminator. */
    kind: "timed";

    /** The samples, at least two, their seconds strictly increasing. */
    samples: readonly IAutoMovieMotionTrajectory.ISample[];
  }

  /** The state of an entity on its trajectory at a second. */
  export interface IState {
    /** Distance travelled along the path, metres. */
    distance: number;

    /** Speed along the path, metres per second. */
    speed: number;

    /**
     * The rate of speed along the path, metres per second squared, negative
     * while slowing; 0 before the trajectory begins and after it ends.
     */
    acceleration: number;

    /**
     * The rate of `acceleration`, metres per second cubed: 0 on a trajectory
     * without a jerk cap, whose acceleration is constant within each phase of
     * its profile, and `Δa / τ` on each ramp of a jerk-capped one; a timed
     * trajectory reads it from its cubic path. 0 before the trajectory begins and after
     * it ends.
     */
    jerk: number;

    /**
     * Distance travelled forward less distance travelled in reverse, metres:
     * what a road wheel rolls, as `distance` is what the path covers.
     */
    progress: number;

    /**
     * The path's grade where the entity is, rise over horizontal run, positive
     * where the path climbs in the direction of travel.
     */
    grade: number;

    /**
     * The path's signed curvature seen from above, one over metres: positive
     * where it bends to the left of the way the entity travels, zero on a
     * straight leg.
     */
    curvature: number;

    /**
     * The curvature's rate along the path, one over metres squared per metre of
     * `distance`: zero on straights and turns, constant on a clothoid,
     * quadratic and continuous on a Bloss easement, so `curvatureRate * speed`
     * is the curvature's rate in time. A timed trajectory reads it from its cubic
     * path.
     */
    curvatureRate: number;

    /**
     * The rate of `curvatureRate` along the path, one over metres cubed per
     * metre of `distance`: zero on straights, turns and clothoids, and linear
     * on a Bloss easement, `6 Δκ (1 − 2t) / L²` at its share `t` of its length
     * `L`; a timed trajectory reads it from its cubic path. The curvature's second
     * derivative in time is `curvatureSecond v² + curvatureRate a`, which a
     * leaning vehicle's roll acceleration reads in closed form.
     */
    curvatureSecond: number;

    /** Whether the entity travels backward, facing against its motion. */
    reverse: boolean;

    /**
     * The root's placement in the world: on the path, facing the way the entity
     * faces, pitched with the grade.
     */
    placement: IAutoMovieTransform;
  }

  /**
   * A stretch of a planned path where it bends: its least radius and the
   * fastest it is taken, with the trajectory fields a refusal names.
   */
  export interface IBend {
    /**
     * The trajectory field a refusal of the radius names: `trajectory.legs[k].radius`
     * (`trajectory.legs[k].curvature` for a clothoid), or `samples[i]` for a timed
     * trajectory.
     */
    radiusField: string;

    /**
     * The trajectory field a refusal of the speed names: the mark or rate that sets
     * the leg's top speed, `trajectory.cruise` without marks, or `samples[i]`.
     */
    speedField: string;

    /** The least radius of the path seen from above, metres. */
    radius: number;

    /** The fastest the bend is taken, metres per second. */
    speed: number;

    /**
     * The film second the bend begins, or for a timed trajectory the second its
     * radius or its balance is worst.
     */
    time: number;
  }

  /** One leg of a planned trajectory: where it lies and the fastest it is taken. */
  export interface ILegSpan {
    /** The distance along the path where the leg begins, metres. */
    from: number;

    /** The leg's length along the path, its grade included, metres. */
    span: number;

    /** The greatest speed reached on the leg, metres per second. */
    fastest: number;
  }

  /**
   * A point where the path's curvature jumps: a join of a trajectory of legs
   * without a transition, or a knot of a timed trajectory where its cubic pieces
   * meet with different curvature. A steering angle read from the curvature
   * steps there.
   */
  export interface IStep {
    /** The trajectory field to change: `trajectory.legs[k]` or `samples[i]`. */
    field: string;

    /** The distance along the path, metres. */
    distance: number;

    /** The film second the entity passes it. */
    time: number;

    /** The curvature before it, one over metres. */
    before: number;

    /** The curvature after it, one over metres. */
    after: number;

    /** The speed there, metres per second. */
    speed: number;
  }

  /**
   * An easement of the path, explicit or inserted by `transition`, clothoid or
   * Bloss, and the fastest its curvature turns in time.
   */
  export interface IEasement {
    /** The trajectory field that sets it: `trajectory.legs[k]` or `trajectory.transition`. */
    field: string;

    /** The distance along the path where it begins, metres. */
    from: number;

    /** Its length along the path, metres. */
    span: number;

    /**
     * Its greatest curvature rate along the path, one over metres squared,
     * signed: a clothoid's constant rate, or a Bloss easement's at its middle,
     * 1.5 times the mean.
     */
    curvatureRate: number;

    /** The greatest speed on it, metres per second. */
    fastest: number;
  }

  /** A named instant of a plan. */
  export interface IPlanInstant {
    /** The instant's second on the trajectory's clock. */
    time: number;

    /** The instant's name, such as `depart`, `cruise` or `stop<k>`. */
    label: string;
  }

  /** A trajectory made ready to sample. */
  export interface IPlan {
    /** The discriminator: a planned trajectory, told from an unplanned one. */
    kind: "plan";

    /** The trajectory, of legs or timed. */
    trajectory: IAutoMovieMotionTrajectory.ITrajectory | IAutoMovieMotionTrajectory.ITimed;

    /** The path's length, metres. */
    length: number;

    /** The film second the trajectory ends. */
    end: number;

    /** The greatest speed reached, metres per second. */
    peak: number;

    /**
     * Named instants in time order: `depart` where the trajectory begins and `stop`
     * where it ends; without speed marks, `cruise` when the cruising speed is
     * reached and held and `brake` when the final braking starts; with speed
     * marks, `leg<k>Start` where the k-th leg from 1 begins after the first,
     * and `stop<k>` and `depart<k>` where the entity stops at the end of the
     * k-th leg and moves on; `turn<k>Start` and `turn<k>End` for the k-th leg
     * when it is a turn.
     */
    instants: readonly IAutoMovieMotionTrajectory.IPlanInstant[];

    /** Where the path bends, for the entities' limits. */
    bends: readonly IAutoMovieMotionTrajectory.IBend[];

    /** Each leg's stretch of the path; none for a timed trajectory. */
    legSpans: readonly IAutoMovieMotionTrajectory.ILegSpan[];

    /** Where the curvature jumps, in path order. */
    steps: readonly IAutoMovieMotionTrajectory.IStep[];

    /** The clothoid stretches, in path order; none for a timed trajectory. */
    easements: readonly IAutoMovieMotionTrajectory.IEasement[];

    /**
     * Film seconds, strictly increasing from the trajectory's start to its end,
     * between which the state is a smooth function of time: for a trajectory of
     * legs, every change of the speed profile's phase and every join of the
     * laid rows (legs, easements, curvature steps), each also shifted by the
     * jerk cap's window on a jerk-capped trajectory; for a timed trajectory, each
     * sample interval cut into equal pieces. A reader integrating along the
     * trajectory, such as a wheel's rolled length, applies a fixed quadrature on
     * each interval. The first is the trajectory's start second.
     */
    knots: readonly number[];

    /**
     * The progress along the path in time of a trajectory of legs, which a cycle
     * reads (`IAutoMovieMotionCycle.IDistance`); null for a timed trajectory and
     * for a jerk-capped one, whose acceleration is no longer constant between
     * the profile's phases.
     */
    profile: IAutoMovieSpeedProfile.IProfile | null;

    /**
     * The film second at which a distance along the path is first reached; a
     * distance before the start gives the start and one past the end the end.
     */
    when: (distance: number) => number;

    /**
     * The state at a second; before the trajectory begins it is the start and after
     * it ends the end.
     */
    at: (t: number) => IAutoMovieMotionTrajectory.IState;
  }

  /**
   * The result of planning a trajectory or reporting its authored defects.
   */
  export type IResult = IAutoMovieResult<IPlan, IError, null>;

  /** A trajectory constraint and the range of admissible repairs, if known. */
  export interface IError extends IAutoMovieConstraintError {
    /** A repair range, or null when one cannot be stated. */
    readonly feasible: IAutoMovieErrorRange | null;
  }

}
