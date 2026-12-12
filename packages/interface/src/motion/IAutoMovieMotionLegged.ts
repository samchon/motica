import type { IAutoMovieEntity } from "../entity/IAutoMovieEntity";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieGaitTable } from "./IAutoMovieGaitTable";
import type { IAutoMovieMotionCycle } from "./IAutoMovieMotionCycle";
import type { IAutoMovieMotionEntityPlan } from "./IAutoMovieMotionEntityPlan";
import type { IAutoMovieMotionGround } from "./IAutoMovieMotionGround";
import type { IAutoMovieMotionLeggedMoved } from "./IAutoMovieMotionLeggedMoved";
import type { IAutoMovieMotionTrajectory } from "./IAutoMovieMotionTrajectory";

/**
 * Data contracts of a legged entity's footfall plan: which gait and lead each
 * stride takes along a trajectory, when every foot lands and lifts, and the cues a
 * rider or a walker beside the animal times to.
 *
 * `AutoMovieMotionLegged.plan` reads them. Use them to move a horse, a dog, a
 * camel or any entity with a gait table (`IAutoMovieGaitTable`) along a planned
 * trajectory of legs (`IAutoMovieMotionTrajectory`). A wheeled entity moves on its
 * vehicle parameters (`IAutoMovieMotionVehicle`) instead, and a person on the
 * human step and base laws. Seconds are film seconds, speeds metres per second
 * and lengths metres.
 *
 * A stride runs from just after the reference foot's touchdown to its next
 * touchdown, so in a canter or gallop it runs from the trailing hind to the
 * leading fore and the suspension falls at its boundary: a change of gait or
 * lead takes effect there, and a flying change swaps all four limbs within one
 * suspension, as a correct change does (no fore-first "late behind" change, no
 * cross-canter).
 */
export namespace IAutoMovieMotionLegged {
  /** What to plan. */
  export interface IProps<
    Gait extends string = string,
    Effector extends string = string,
    Pair extends string = "fore" | "hind",
  > {
    /** The gait table with at least one named planting effector. */
    table: IAutoMovieGaitTable<Gait, Effector, Pair>;

    /** The body's dimensions the table is read at. */
    body: IAutoMovieMotionLegged.IBody;

    /**
     * Stable seed text for the animal's individual stride tempo. Reuse it
     * across trajectories to keep the same share of the table's stride spread. A
     * seed draws one share in `[-1, 1)` for the whole plan. An explicit
     * `body.tempo` takes precedence. Absent both, the share is 0.
     */
    seed?: string;

    /**
     * The planned trajectory of legs the entity's root follows: its speed profile
     * times the strides and its curvature chooses the canter lead. A leg driven
     * in reverse takes the table's backward gait
     * (`IAutoMovieGaitTable.backward`, a horse's rein-back). A timed trajectory has
     * no speed profile and is refused.
     */
    trajectory: IAutoMovieMotionTrajectory.IPlan;

    /**
     * Commanded gaits, each over a window of film seconds: a stride starting
     * inside a window takes its gait, and its lead when given, whatever the
     * speed calls for, as a rider's aid commands it. A window that changes the
     * gait starts a stride at its `from`, the stride before lengthened or
     * shortened by up to half a stride to end there, so a group of animals
     * given the same cues changes gait at the same second whatever their sizes,
     * as a ridden formation does. Windows increase and do not overlap. Outside
     * every window the speed chooses the gait. Absent, none.
     */
    cues?: readonly IAutoMovieMotionLegged.ICue<Gait>[];

    /**
     * How many strides a change of gait takes. Absent, the cited defaults of
     * `ITransition`.
     */
    transition?: IAutoMovieMotionLegged.ITransition;
  }

  /** The body a table is read at. */
  export interface IBody {
    /**
     * Height at the withers, metres; positive. Unless the table is absolute it
     * scales every speed and stride time by `sqrt(withers / table.reference)`.
     */
    withers: number;

    /**
     * Height of the hip joint above the ground standing, metres; positive: the
     * leg length a Froude change rule (`IAutoMovieGaitTableFroude`) is read
     * on.
     *
     * @exclusiveMinimum 0
     */
    hip: number;

    /**
     * Body mass, kilograms; positive. Required when the table has a mass change
     * rule (`IAutoMovieGaitTableMass`), unused otherwise.
     */
    mass?: number;

    /**
     * Where the stride time sits in the table's spread, from −1 (quickest) to 1
     * (slowest); the individual tempo an animal keeps at every speed. Absent,
     * `IProps.seed` supplies the share, or 0 when the plan has no seed.
     */
    tempo?: number;
  }

  /** A gait commanded over a window. */
  export interface ICue<Gait extends string = string> {
    /** The window's first film second. */
    start: number;

    /** The window's last film second, after `from`. */
    end: number;

    /** The gait, one the table declares, ordered or explicit. */
    gait: Gait;

    /**
     * The lead of a leaded gait (a canter or gallop): a counter-canter when it
     * is the outside one. Absent, the inside lead of the turn the entity is in
     * or comes to (`IStride.lead`). Ignored by a gait without a lead.
     */
    lead?: IAutoMovieMotionLegged.Lead;
  }

  /** The side of a leaded gait's leading limbs. */
  export type Lead = "left" | "right";

  /**
   * How many strides a change of gait takes: each foot's touchdown share and
   * duty factor pass from the old gait's to the new one's by minimum jerk over
   * that many strides, each foot's own rhythm kept continuous, as the limb
   * oscillators of a gait settle into their new phase offsets (Ijspeert,
   * "Central pattern generators for locomotion control in animals and robots",
   * Neural Networks 21:642-653, 2008). The last stride of the old gait
   * lengthens or shortens by up to half a stride so that each foot's swing
   * across the change stays between the two gaits' steady swings, a swing being
   * the stride less the duty factor (Hildebrand, "Symmetrical gaits of horses",
   * Science 150:701-708, 1965), or, for a change a cue commands, so that it
   * ends at the cue's start. A change of lead alone is not blended: it swaps in
   * one suspension.
   */
  export interface ITransition {
    /**
     * Strides for a change between two symmetrical gaits, such as walk to trot,
     * or two leaded ones, such as canter to gallop: a direct transition, where
     * the new footfall sequence follows from one stride to the next, as trained
     * dressage horses change between walk and trot (Argue and Clayton, "A
     * preliminary study of transitions between the walk and trot in dressage
     * horses", Acta Anatomica 146:179-182, 1993) at the speed the
     * inverted-pendulum walk gives out (Griffin, Kram, Wickler and Hoyt,
     * "Biomechanical and energetic determinants of the walk-trot transition in
     * horses", J Exp Biol 207:4215-4223, 2004); positive. Absent, 1.
     */
    direct?: number;

    /**
     * Strides for a change between a symmetrical and a leaded gait, such as
     * trot to canter, where one diagonal pair dissociates over about two and a
     * half strides, beginning with the leading fore's early landing
     * (Nauwelaerts, Aerts and Clayton, "Spatio-temporal gait characteristics
     * during transitions from trot to canter in horses", Zoology 116:197-204,
     * 2013); positive. Absent, 2.5.
     */
    dissociating?: number;
  }

  /** One stride. */
  export interface IStride<
    Gait extends string = string,
    Effector extends string = string,
  > {
    /**
     * Its index along the plan, from 0.
     *
     * @minimum 0
     * @multipleOf 1
     */
    index: number;

    /** The film second it starts: its reference foot's previous touchdown. */
    start: number;

    /** The film second it ends; `Infinity` for a stride the entity halts in. */
    end: number;

    /** Its gait. */
    gait: Gait;

    /**
     * Its lead: for a leaded gait the side of its leading limbs, commanded by a
     * cue or else the inside of the turn the entity is in, the side of the next
     * turn on a straight before it, a change at the middle of a straight
     * between turns of opposite sides, and the left lead on a trajectory without
     * turns. A gait without a lead reports `left`.
     */
    lead: IAutoMovieMotionLegged.Lead;

    /**
     * Each planting effector's touchdown share and duty factor in this stride,
     * in the table's limb order, blended while a change of gait passes.
     * Touchdown shares are in `[0, 1)` as in the table; a foot at share `t > 0`
     * lands `t` of the way through the stride, and a foot at share 0 (the
     * reference foot) lands at its end.
     */
    footfalls: IAutoMovieMotionCycle.IFootfall[];

    /**
     * How far a change of gait has passed at this stride, 0 to 1; 1 for a
     * stride of a settled gait.
     *
     * @minimum 0
     * @maximum 1
     */
    settled: number;

    /** The effectors of this gait that land together, in pairs. */
    pairs: IAutoMovieMotionLegged.IPair<Effector>[];
  }

  /**
   * Two effectors that land together in a gait: a diagonal pair (a fore and the
   * opposite hind, as in a trot or a canter's middle beat) or a lateral pair
   * (both feet of one side, as in a pace).
   */
  export interface IPair<Effector extends string = string> {
    /** Which pair: named after its fore's side, as riders name a diagonal. */
    type: "diagonal" | "lateral";

    /** The side of its fore. */
    side: "left" | "right";

    /** The fore. */
    fore: Effector;

    /** The hind. */
    hind: Effector;
  }

  /** One foot's stance: from its touchdown to its lift-off. */
  export interface IStance<Effector extends string = string> {
    /** The planting effector. */
    effector: Effector;

    /**
     * Its count among this effector's stances, from 1.
     *
     * @minimum 1
     * @multipleOf 1
     */
    count: number;

    /** The stride its touchdown belongs to. */
    stride: number;

    /** The touchdown, film seconds. */
    start: number;

    /** The lift-off, film seconds; `Infinity` for a foot that stays down. */
    end: number;
  }

  /** A planned footfall sequence. */
  export interface IPlan<
    Gait extends string = string,
    Effector extends string = string,
  > {
    /**
     * The published stride clock, named `stride`: one turn per stride, its
     * footfalls those of the stride in progress. A rider phase-locks to it.
     */
    cycle: IAutoMovieMotionCycle.IPlanned;

    /** The strides in order. */
    strides: IAutoMovieMotionLegged.IStride<Gait, Effector>[];

    /** Every stance of every effector, ordered by touchdown, ties in limb order. */
    stances: IAutoMovieMotionLegged.IStance<Effector>[];

    /**
     * The cues, in film-second order: `<effector>On<count>` and
     * `<effector>Off<count>` at each touchdown and lift-off;
     * `<side>DiagonalOn<stride>` and `<side>LateralOn<stride>` where a pair
     * lands together; `gait:<from>-<to>` and `lead:<from>-<to>` at the boundary
     * where a change takes effect.
     */
    instants: IAutoMovieMotionEntityPlan.IInstant[];
  }

  /**
   * What `AutoMovieMotionLegged.move` reads: the footfall plan's props and the
   * entity whose rig it poses.
   */
  export interface IMove<
    Gait extends string = string,
    Effector extends string = string,
    Link extends string = string,
    Pair extends string = "fore" | "hind",
  > extends IAutoMovieMotionLegged.IProps<Gait, Effector, Pair> {
    /**
     * The entity moved, such as `AutoMovieArchetypeQuadrupedEntity.of`'s: an
     * effector for each of the table's limbs, of the same id, whose chain runs
     * root to tip down to the link that carries it, every link of the chain on
     * a spherical joint under the chain's first link's parent.
     */
    entity: IAutoMovieEntity<Link>;

    /**
     * The link whose joint the head's nod (`IAutoMovieGaitTable.IGait.nod`)
     * pitches, the head and whatever it carries turning with it: a quadruped's
     * `neck`. Use a spherical joint outside the planted limb chains. Absent,
     * the head does not nod.
     */
    neck?: Link;

    /**
     * The ground the feet are planted on and the body is fitted to over its
     * feet; level at `y = 0` when absent.
     */
    ground?: IAutoMovieMotionGround;

    /**
     * Whether the body leans into a turn: true rolls it about its long axis on
     * the ground toward the turn's inside by the steady-turn balance `atan(v² κ
     * / g)` of its speed and the trajectory's curvature, as horses on a circle lean
     * by the gravitational and centripetal prediction (Pfau et al., "Effect of
     * turning on the movement of the horse", J Exp Biol 215:3624-3630, 2012);
     * the planted feet keep their places. Absent, `false`: the body stays
     * upright through a turn.
     */
    lean?: boolean;

    /**
     * The root of a tail, an unlocked spherical link such as a quadruped's
     * `tail`, with the unlocked spherical links that hang from it one from
     * another (a quadruped's `tailMiddle` and `tailTip`). The branch hangs
     * from the body, clear of the planted limb chains in either direction,
     * forks nowhere and holds no `neck`. Each link's segment runs from its
     * joint to the next link's; the last link's runs to twice its centre of
     * mass, so the last link needs a body whose centre of mass lies away
     * from its joint, as `AutoMovieArchetypeQuadrupedEntity.of` gives it.
     *
     * The tail trails its accelerating parent as a chain of damped uniform
     * rods: each joint swings at the natural angular frequency
     * `sqrt(3 g / (2 L))` radians per second of the rod it carries, `L` the
     * length in metres from that joint to the tail's far end, so the chain
     * curls toward its tip. Damping follows Bechthold et al.'s measured
     * hanging-hair decrement through `AutoMovieEngineMotionSecondary`.
     * Absent, the tail is carried rigidly.
     */
    tail?: Link;
  }

  /** A moved entity or its motion preparation errors. */
  export type IMoveResult<
    Gait extends string = string,
    Effector extends string = string,
    Link extends string = string,
  > = IAutoMovieResult<IAutoMovieMotionLeggedMoved<Gait, Effector, Link>, IAutoMovieMotionError, null>;

  /** The footfall sequence or its motion preparation errors. */
  export type IPlanResult<
    Gait extends string = string,
    Effector extends string = string,
  > = IAutoMovieResult<IPlan<Gait, Effector>, IAutoMovieMotionError, null>;

  /**
   * A four-legged posture an act passes through: standing square, head to the
   * ground, sitting, lying on the chest or a side, on the back, reared,
   * bucking, the fore lowered in a play bow, or a hind foot raised to scratch.
   */
  export type Posture =
    | "stand"
    | "headDown"
    | "sit"
    | "lie"
    | "lieLeft"
    | "lieRight"
    | "supine"
    | "rear"
    | "buck"
    | "playBow"
    | "scratchLeft"
    | "scratchRight";

  /** One posture of an act, and what bears the body in it. */
  export interface IPoseKey<
    Effector extends string = string,
    Link extends string = string,
  > {
    /** The film second the body is in the posture. */
    time: number;

    /** The posture. */
    posture: Posture;

    /** The feet planted through it; the posture's own when absent. */
    planted?: readonly Effector[];

    /** Links turned from the posture, degrees on each link's own axes. */
    turns?: Readonly<Partial<Record<Link, readonly [number, number, number]>>>;

    /** Whether the body stops there; it passes through when absent. */
    stop?: boolean;
  }

  /** A shake of the body's loose parts, such as a dog drying itself. */
  export interface IPoseShake<Link extends string = string> {
    /** The links that shake, from the head backward. */
    links: readonly Link[];

    /** The film second the shake starts. */
    start: number;

    /** The film second it ends. */
    end: number;

    /**
     * Cycles per second, positive.
     *
     * @exclusiveMinimum 0
     */
    rate: number;

    /** Degrees each way about the spine's line. */
    amplitude: number;
  }

  /** An act of keyed postures (`AutoMovieMotionLegged.pose`). */
  export interface IPose<
    Gait extends string = string,
    Effector extends string = string,
    Link extends string = string,
  > {
    /** The posed entity. */
    entity: IAutoMovieEntity<Link>;

    /** The gait table that names its feet. */
    table: IAutoMovieGaitTable<Gait, Effector>;

    /** The body the table is read at. */
    body: IAutoMovieMotionLegged.IBody;

    /** The postures in time order, at least two. */
    keys: readonly IPoseKey<Effector, Link>[];

    /** Shakes laid over the postures; none when absent. */
    shakes?: readonly IPoseShake<Link>[];

    /** The ground; level through the first key's feet when absent. */
    ground?: IAutoMovieMotionGround;
  }

  /** `pose`'s result. */
  export type IPoseResult<Link extends string = string> = IAutoMovieResult<
    IAutoMovieMotionEntityPlan<Link>,
    IAutoMovieMotionError,
    null
  >;
}
