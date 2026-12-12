import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionFrameTargetSite } from "./IAutoMovieMotionFrameTargetSite";
import type { IAutoMovieMotionGround } from "./IAutoMovieMotionGround";
import type { IAutoMovieMotionHumanBase } from "./IAutoMovieMotionHumanBase";
import type { IAutoMovieMotionHumanClimbStairs } from "./IAutoMovieMotionHumanClimbStairs";
import type { IAutoMovieMotionHumanCrossing } from "./IAutoMovieMotionHumanCrossing";
import type { IAutoMovieMotionHumanEffectorGoal } from "./IAutoMovieMotionHumanEffectorGoal";
import type { IAutoMovieMotionHumanGait } from "./IAutoMovieMotionHumanGait";
import type { IAutoMovieMotionHumanGuard } from "./IAutoMovieMotionHumanGuard";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanStepLocomoted } from "./IAutoMovieMotionHumanStepLocomoted";
import type { IAutoMovieMotionHumanStepMediumGround } from "./IAutoMovieMotionHumanStepMediumGround";
import type { IAutoMovieMotionHumanStepMediumWater } from "./IAutoMovieMotionHumanStepMediumWater";
import type { IAutoMovieMotionHumanStepMediumWind } from "./IAutoMovieMotionHumanStepMediumWind";
import type { IAutoMovieMotionHumanSupportTransfer } from "./IAutoMovieMotionHumanSupportTransfer";
import type { IAutoMovieMotionHumanVariationProfile } from "./IAutoMovieMotionHumanVariationProfile";
import type { IAutoMovieMotionHumanWalkFacingYaw } from "./IAutoMovieMotionHumanWalkFacingYaw";
import type { IAutoMovieMotionHumanWalkGait } from "./IAutoMovieMotionHumanWalkGait";
import type { IAutoMovieMotionHumanWalkParams } from "./IAutoMovieMotionHumanWalkParams";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";

/**
 * Contracts of stepping (`AutoMovieMotionHumanStep`): gaits, steps toward a
 * frame, capture steps, fighting-stance footwork, strides over obstacles,
 * stairs, lunges and following a partner.
 */
export namespace IAutoMovieMotionHumanStep {
  /** A gait and any support that carries its whole route. */
  export interface IGait<
    Gait extends IAutoMovieMotionHumanWalkGait | IAutoMovieMotionHumanGait.RunPace =
      IAutoMovieMotionHumanWalkGait | IAutoMovieMotionHumanGait.RunPace,
  > {
    /** The custom gait or a named running pace. */
    gait: Gait;

    /** The support prop; the fixed ground when absent. */
    on?: IAutoMovieMotionHumanWalkParams.IOn;
  }

  /** A complete gait and the time its action clock must reach. */
  export interface IGaitPart extends IAutoMovieMotionHumanPreparedPart {
    /** The gait's end in seconds from its start. */
    end: number;
  }

  /** A complete walking base and the clock that starts it at entry. */
  export interface IPreparedWalk {
    /** The walk's clock from its entry through its final footfall. */
    phases: IAutoMovieMotionHumanPhases<"start" | "travel" | "end">;

    /** The walking base and its footfalls and plants. */
    base: IAutoMovieMotionHumanPreparedPart;
  }

  /**
   * Travel to a root frame in whole steps over a window
   * (`AutoMovieMotionHumanStep.toward`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IToward<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The root frame to arrive at; its heading is the facing on arrival. */
    target: IAutoMovieMotionFrameTarget;
    /** The instant the first step lifts. */
    start: Instant;
    /** The instant the last step lands. */
    end: Instant;
  }

  /**
   * A push caught with capture steps.
   *
   * @template Instant The instants the phases name.
   */
  export interface ICapture<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;
    /** The impulse, newton-seconds, world. */
    impulse: IAutoMovieVector3;
    /** The instant it acts. */
    time: Instant;
  }

  /**
   * One fighting-stance step that keeps the stance
   * (`AutoMovieMotionHumanStep.shuffle`). The foot nearer the direction of
   * travel moves first; the other follows, stepping or dragged, without
   * crossing (IBA coaching manual pp. 36 to 39).
   *
   * Each foot swings on a minimum-jerk path clear of the floor. The root
   * follows the mean of the feet and the gloves keep the guard. The step
   * length defaults to the key `step.stanceShare` of the stance. The period
   * defaults to `step.period`, about three steps a second.
   *
   * @template Instant The instants the phases name.
   */
  export interface IShuffle<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /**
     * How far the stance travels in each step, metres, world; its vertical
     * part is ignored. Each moving foot lands this far from where the turned
     * stance would put it. It may be zero only for a step that turns, changes
     * lead or lands a foot an interrupted step left in the air.
     */
    travel: IAutoMovieVector3;

    /**
     * The foot that moves first; when absent, the foot whose ankle lies
     * farther along the travel (the lead stepping forward, the rear stepping
     * back, the near foot stepping sideways).
     */
    first?: "left" | "right";

    /** The instant the first foot lifts. */
    start: Instant;

    /** The instant the first foot lands. */
    end: Instant;

    /**
     * How the other foot follows; it stays where it stood when absent, as a
     * step-in that lengthens the stance does.
     */
    follow?: IFollow<Instant>;

    /**
     * How many times the step repeats back to back, a whole number, 1 or more;
     * 1 when absent. Each repetition spans `from` to the later of `to` and the
     * follow's end. The event `step<k>` names the k-th's end. The phases must
     * last them all.
     * @minimum 1
     * @multipleOf 1
     */
    count?: number;

    /**
     * The stance's turn about world +Y per step, degrees, positive toward the
     * performer's left; 0 when absent. The stance turns about `pivot`'s ball,
     * or about the middle of the two ankles when absent, and the root's
     * heading turns with it.
     */
    turn?: number;

    /**
     * The foot whose ball stays on the floor while the stance turns about it
     * (a stationary turn on the lead foot); that foot turns in place and does
     * not swing. It rises onto its ball as the turn starts, its heel the
     * step's clearance up and its toes flat on the floor, bears on the ball
     * through every landing of the turn, and sets the heel down as the turn
     * ends. None when absent.
     */
    pivot?: "left" | "right";

    /**
     * With a `pivot`, whether the other foot is left to another part, such as
     * a kick's leg in the air while the body turns on the support foot. The
     * step then writes only the pivot foot and the root. Both feet when absent.
     */
    free?: boolean;

    /**
     * The lead to finish with, on the last step. When it differs from the
     * entry's, each foot lands where the other stood, mirrored across the
     * facing, so the stance changes lead. The entry's lead when absent.
     */
    lead?: "left" | "right";
  }

  /**
   * How the following foot of a shuffle restores the stance.
   *
   * @template Instant The instants the phases name.
   */
  export interface IFollow<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /**
     * How the foot follows:
     *
     * - `step`: lifted clear by the key `step.clearance` once the first foot
     *   has landed, so the weight moves to it first;
     * - `drag`: slid along the floor, possibly while the first foot is still
     *   in the air, as a stepping jab's rear foot.
     */
    type: "step" | "drag";

    /** The instant the foot starts to follow. */
    start: Instant;

    /** The instant it stands again. */
    end: Instant;
  }

  /**
   * The stepping a flight of stairs takes (`AutoMovieMotionHumanStep.climbing`):
   * the flight's tread count and the stepping pattern.
   */
  export interface IClimbing {
    /**
     * The flight's treads, a whole number, 1 or more.
     * @minimum 1
     * @multipleOf 1
     */
    count: number;

    /**
     * One foot per tread (`stepOverStep`) or both feet on each
     * (`stepByStep`); `stepOverStep` when absent.
     */
    pattern?: "stepOverStep" | "stepByStep";
  }

  /** How long a flight's climb takes at the body's stair cadence. */
  export interface IClimbed {
    /** The steps, one foot moving per step. */
    steps: number;

    /** The steps' seconds, from the first lift to the last tread contact. */
    duration: number;

    /** The settle on the last tread after arriving, seconds (`stairs.settle`). */
    settle: number;
  }

  /**
   * A flight of stairs climbed up or down from the act's start, one foot per
   * step (`AutoMovieMotionHumanStep.climb`). It takes the flight, the pattern,
   * the lead foot, the prop the treads belong to and the handrail.
   *
   * @template Instant The instants the phases name.
   */
  export interface IClimb<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > extends Omit<IAutoMovieMotionHumanClimbStairs.IParams, "manner"> {
    /** The act's phases; the climb starts at their start. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /**
     * The instant the last foot lands on the last tread. Skill and seed can
     * move the intermediate steps within this window. The feet hold the last
     * tread from this instant to the phases' end.
     */
    end: Instant;
  }

  /** The base poses to try for a set of goals (`AutoMovieMotionHumanStep.stance`). */
  export interface IStanceProps {
    /** The goals every candidate must bring within reach. */
    goals: readonly IAutoMovieMotionHumanEffectorGoal[];
    /** The candidates in the order tried. */
    candidates: readonly ("stay" | "step")[];
  }

  /** The chosen base pose. */
  export interface IStance {
    /** The candidate chosen. */
    candidate: "stay" | "step";
    /** The root frame of the stance, world. */
    root: IAutoMovieRigidTransform;
  }

  /** Parameters. */
  export interface IParams {
    /** The direction in the stance's own frame. */
    direction: "forward" | "back" | "left" | "right";

    /**
     * How many steps, a whole number of at least 1; 1 when absent. Each step
     * takes the default `step.period` (0.35 s, about three steps a second), so
     * the phrase lasts `steps` times that.
     * @minimum 1
     * @multipleOf 1
     */
    steps?: number;

    /**
     * Each step's length, metres. The foot leading the step moves first, so
     * the stance opens by this length before the other foot follows; the
     * open stance spans at most the legs' longest step (the trailing hip
     * extended 28 degrees and the leading one flexed 20, Perry and
     * Burnfield), less the stance the performer stands in. A turning or
     * lead-changing phrase may be in place (zero). When absent, turns and
     * lead changes stay in place and straight steps travel
     * `step.stanceShare` (a half) of that stance's length; from one planted
     * foot, the other lifted, which stands no length, of the performer's own
     * fighting stance (`AutoMovieMotionHumanGuard.take`, the key
     * `guard.stance.length`).
     */
    length?: number;

    /**
     * Heading change about world +Y, degrees across the phrase. Positive turns
     * toward the performer's left. Minus 90 to 90 degrees per step. Zero when
     * absent. The motion plan admits the per-step bound.
     */
    turn?: number;

    /** Lead to finish with on the last step. The current lead when absent. */
    lead?: "left" | "right";

    /**
     * Sporting guard carried through the phrase. Boxing is closer to the face.
     * Kickboxing uses the existing, more open guard. Absent uses the existing
     * guard.
     */
    guard?: IAutoMovieMotionHumanGuard.Style;

    /**
     * How it is performed (`IAutoMovieMotionManner`): its pace, variation and
     * consistency only, since its contacts and outcome time it otherwise;
     * neutral when absent.
     */
    manner?: Pick<IAutoMovieMotionManner, "pace" | "variation" | "consistency">;
  }

  /**
   * A stride over a low obstacle, such as a kerb or a hurdle
   * (`AutoMovieMotionHumanStep.over`).
   *
   * The lead foot lifts over the obstacle and lands beyond; the trail foot
   * follows and lands beside it. Every sole point clears the top by 0.1 m, a
   * margin that does not grow with height (Patla and Rietdyk 1993, Gait
   * Posture 1:45). The trail foot rises on its ball while the lead swings.
   * Read the swings' lengths from `measureOver`.
   *
   * Refusals: `reach` (axis `obstacle`) when its near side is beyond one leg
   * length of the feet: step nearer first. `parameter` (axis `obstacle`) when
   * it is higher than 0.55 of the hip height: climb or vault it instead.
   * `reach` (axis `onto`) when the landing is off that surface: move nearer.
   *
   * @template Instant The instants the phases name.
   */
  export interface IOver<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The four instants of the two swings. */
    times: IOverAt<Instant>;

    /**
     * The obstacle prop's subject, ahead along the heading; its contacts
     * declare its near edge, height and depth.
     */
    obstacle: string;

    /** The leading foot; the right when absent. */
    lead?: AutoMovieHumanSide;

    /**
     * The level surface beyond the obstacle both feet land on, such as a
     * bathtub's floor inside its rim. The starting floor's height when absent.
     */
    onto?: IAutoMovieMotionHumanCrossing.ISurface;
  }

  /**
   * The instants of a stride over an obstacle.
   *
   * @template Instant The instants the phases name.
   */
  export interface IOverAt<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The lead foot leaves the floor. */
    leadToeOff: Instant;

    /** The lead foot lands beyond the obstacle. */
    leadContact: Instant;

    /** The trail foot leaves the floor. */
    trailToeOff: Instant;

    /** The trail foot lands. */
    trailContact: Instant;
  }

  /** The obstacle whose stride `AutoMovieMotionHumanStep.measureOver` times. */
  export interface IMeasureOver {
    /** The obstacle prop's subject. */
    obstacle: string;

    /** The leading foot when the action selects it explicitly. */
    lead?: AutoMovieHumanSide;
  }

  /** How long each swing over an obstacle takes, seconds. */
  export interface IOverMeasure {
    /** The lead foot's swing, seconds. */
    lead: number;

    /** The trail foot's swing, seconds. */
    trail: number;

    /** Near-edge distance from the midpoint of the entered ankles, metres. */
    standOff: IStandOff;
  }

  /** Where the rig can start relative to the fixed near edge, in metres. */
  export interface IStandOff {
    /** The farthest entered toe projected along the crossing. */
    minimum: number;

    /** The farthest near edge that still permits a landing beyond the obstacle. */
    maximum: number;

    /** The measured near edge of the named obstacle at the current entry. */
    actual: number;
  }

  /**
   * One foot crossed behind the other (`AutoMovieMotionHumanStep.cross`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ICross<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The foot lands across. */
    time: Instant;

    /** The stepping foot. */
    side: AutoMovieHumanSide;

    /**
     * Metres the foot crosses past the other foot's line, positive.
     * @exclusiveMinimum 0
     */
    by: number;
  }

  /**
   * Walking with a partner at a kept offset (`AutoMovieMotionHumanStep.follow`).
   *
   * The named action supplies the partner's stationary support or complete
   * straight, level walking schedule.
   *
   * @template Instant The instants the phases name.
   */
  export interface IFollowPartner<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The partner's subject. */
    partner: string;

    /** The partner's placed action covering the window. Required to verify its motion. */
    anchor?: string;

    /** The following starts; the offset to the partner's root is read here. */
    start: Instant;

    /** The following ends. */
    end: Instant;
  }

  /**
   * A lunge onto the leading foot (`AutoMovieMotionHumanStep.lunge`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ILunge<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The leading foot. */
    side: AutoMovieHumanSide;

    /**
     * Metres the leading foot lands ahead of where it left, positive.
     * @exclusiveMinimum 0
     */
    travel: number;

    /** The leading foot leaves. */
    start: Instant;

    /** The leading foot lands. */
    time: Instant;

    /** Both feet are back; the lunge holds to the act's end when absent. */
    back?: Instant;
  }

  /**
   * How a locomotion travels:
   *
   * - `walk`, `run`: forward;
   * - `crouch`: forward with the knees kept bent;
   * - `shuffle`: sideways without crossing the feet;
   * - `backpedal`: backward;
   * - `hop`: on one foot;
   * - `skip`: stepping and hopping in turn;
   * - `gallop`: one foot always ahead;
   * - `prone`: face down on the forearms.
   */
  export type LocomoteMode =
    | "walk"
    | "run"
    | "crouch"
    | "shuffle"
    | "backpedal"
    | "hop"
    | "skip"
    | "gallop"
    | "prone";

  /** What a locomotion moves through or on. */
  export type IMedium =
    | IAutoMovieMotionHumanStepMediumWind
    | IAutoMovieMotionHumanStepMediumWater
    | IAutoMovieMotionHumanStepMediumGround;

  /** A locomotion, as `AutoMovieMotionHumanStep.measureLocomote` takes it. */
  export interface IMeasureLocomote {
    /** How the body travels. */
    mode: LocomoteMode;

    /**
     * Ground points passed after the entry, world metres. A point behind the
     * body reverses it. In place when absent.
     */
    path?: readonly IAutoMovieVector3[];

    /**
     * Cycles performed in place, at least 1; read only without a path. One
     * when absent.
     */
    cycles?: number;

    /**
     * Metres per second, positive, or a walk's pace; the mode's comfortable
     * speed when absent.
     */
    speed?: number | IAutoMovieMotionHumanGait.WalkPace;

    /**
     * The step's scale at the same speed, in [0.6, 1.3]; 1 when absent.
     * @minimum 0.6
     * @maximum 1.3
     */
    stride?: number;

    /**
     * The arms' swing scale, in [0, 2]; 1 when absent.
     * @minimum 0
     * @maximum 2
     */
    armSwing?: number;

    /**
     * Degrees the elbows are held out from the body, in [0, 30]; 0 when absent.
     * @minimum 0
     * @maximum 30
     */
    elbows?: number;

    /**
     * The heading at arrival, degrees about +Y; as `facing` leaves it when
     * absent.
     */
    face?: number;

    /**
     * Where the chest faces: along the path, toward a live target, or a
     * heading in degrees. `path` when absent.
     */
    facing?:
      | "path"
      | IAutoMovieMotionFrameTarget
      | IAutoMovieMotionHumanWalkFacingYaw;

    /**
     * How a corner is turned: in steps, on one planted foot, or about the
     * heels and balls in place. Chosen by the angle when absent.
     */
    turn?: "step" | "pivot" | "spin";

    /** Whether the body enters already travelling; from rest when absent. */
    entry?: "rest" | "moving";

    /** Whether the body leaves travelling; to rest when absent. */
    stop?: "rest" | "moving";

    /** The foot that leads or hops; chosen by the path when absent. */
    lead?: AutoMovieHumanSide;

    /** The terrain the feet are fitted to; the scene's floor when absent. */
    ground?: IAutoMovieMotionGround;

    /** What the body moves through; air and firm ground when absent. */
    medium?: readonly IMedium[];

    /** The carried mass, kilograms, 0 or more; it slows the pace. 0 when absent. */
    load?: number;

    /** The body's gait profile; an able adult's when absent. */
    profile?: IAutoMovieMotionHumanVariationProfile;

    /**
     * A partner's prepared walk whose step times this walk keeps, as walkers
     * holding hands fall into step (Zivotofsky and Hausdorff 2007): each step
     * lifts and lands when the partner's step of the same index does, counted
     * from the partner's first toe-off. Only a walk from rest to rest along a
     * single leg takes it, in as many steps as the partner's. The walk's own
     * seeded stride-time variability when absent.
     */
    entrain?: IAutoMovieMotionHumanPreparedPart;
  }

  /** One landing of a locomotion. */
  export interface ILocomoteFootfall {
    /** The foot, or the forearm in `prone`. */
    side: AutoMovieHumanSide;

    /** Seconds from the first foot's leaving. */
    time: number;

    /** The contact point, world metres. */
    point: IAutoMovieVector3;
  }

  /** `measureLocomote`'s result. */
  export type ILocomoteMeasure = IAutoMovieResult<
    IAutoMovieMotionHumanStepLocomoted,
    IAutoMovieMotionError,
    IAutoMovieMotionHumanStepLocomoted | null
  >;

  /** A foot schedule prepared before the surrounding clock is placed. */
  export interface IPreparedLocomotion {
    /** The schedule's last landing, in seconds from the first lift. */
    end: number;

    /** Place this schedule in the action's clock, retaining its entered pose on refusal. */
    place<Instant extends string>(
      window: ILocomoteWindow<Instant>,
    ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null>;
  }

  /**
   * The clock window of a prepared locomotion.
   *
   * @template Instant The instants the phases name.
   */
  export interface ILocomoteWindow<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The first foot leaves. */
    start: Instant;

    /** The last foot has landed. */
    end: Instant;
  }

  /** A locomotion request with an existing action clock. */
  export interface ILocomote<Instant extends string = IAutoMovieMotionHumanPhases.Instant>
    extends IMeasureLocomote, ILocomoteWindow<Instant> {}

  /** A two-sole stance sliding on one incline under gravity and friction. */
  export interface ISlip<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The slip starts at action zero and occupies the entire finite clock. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The stationary plane, with its origin on the ground and local +Y up from it. */
    plane: IAutoMovieRigidTransform;

    /** Both soles' friction coefficient, dimensionless, below the plane's grade. */
    friction: number;

    /**
     * `rest` begins on two ground plants and is the default. `sliding` continues
     * directly from a placed action leaving both soles bearing on the same fixed
     * plane and sharing the body's tangential velocity in world metres per
     * second. The displayed entry supplies the direction and speed. Travel
     * must be resolvable over the action clock. A transverse continuation's
     * prepared positions and rates must meet the film's refinement.
     */
    entry?: "rest" | "sliding";
  }

  /**
   * A step onto a support that moves, or off one
   * (`AutoMovieMotionHumanStep.board`).
   *
   * @template Instant The instants the phases name.
   */
  export interface IBoard<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** Where each foot lands, read live: on a carrier, a dock or the floor. */
    onto: IAutoMovieMotionHumanBase.IFootTargets;

    /** The foot that steps first; the nearer one when absent. */
    lead?: AutoMovieHumanSide;

    /** The leading foot leaves. */
    start: Instant;

    /** The leading foot lands. */
    time: Instant;

    /** The trailing foot lands. */
    end: Instant;

    /** Grips taken before `from` and held to `to`; none when absent. */
    hands?: Partial<
      Record<AutoMovieHumanSide, IAutoMovieMotionFrameTargetSite>
    >;
  }

  /** A timed crossing between two named rectangular dock surfaces. */
  export interface IDock<
    Instant extends string = string,
  > extends IAutoMovieMotionHumanSupportTransfer {
    /** The action's names for the four fixed contact boundaries. */
    cues: IDockCues<Instant>;
  }

  /** Names for the two toe-offs and two landings, distinct from start, shift and end. */
  export interface IDockCues<Instant extends string = string> {
    /** The lead foot leaves the source at 18% of the action. */
    leadToeOff: Instant;

    /** The lead foot lands on the destination at 44% of the action. */
    leadContact: Instant;

    /** The trailing foot leaves the source at 55% of the action. */
    trailToeOff: Instant;

    /** The trailing foot lands and the root changes frames at 82% of the action. */
    trailContact: Instant;
  }

  /** Dock phases and base tracks ready for action composition. */
  export interface IPreparedDock<Instant extends string = string> {
    /** The action clock and its four contact events. */
    phases: IAutoMovieMotionHumanPhases<Instant | "start" | "shift" | "end">;

    /** The root and foot tracks and their plants on the two live carriers. */
    base: IAutoMovieMotionHumanPreparedPart;
  }
}
