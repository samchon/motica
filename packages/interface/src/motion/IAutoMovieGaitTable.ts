import type { IAutoMovieGaitTableFroude } from "./IAutoMovieGaitTableFroude";
import type { IAutoMovieGaitTableMass } from "./IAutoMovieGaitTableMass";
import type { IAutoMovieGaitTableOverlap } from "./IAutoMovieGaitTableOverlap";
import type { IAutoMovieGaitTableSpeed } from "./IAutoMovieGaitTableSpeed";

/**
 * A legged species' gait data: each gait's clock by speed, its footfall table,
 * how it is changed into, and the trunk, head and limb ranges it moves
 * through.
 *
 * Use it to give an animal, or any entity that walks on planted feet, the gaits
 * a legged locomotion law times its footfalls from: the stride's duration and
 * each foot's stance at a speed, which gait a speed calls for, and how far the
 * trunk, head and limbs move. A wheeled or floating entity is driven by its
 * vehicle parameters (`IAutoMovieMotionVehicle`) instead, and a person walks on
 * the human step and base laws, not on a gait table. Species producers own the
 * values and record whether each is observed, derived or authored. Each
 * effector's swing and plant are planned from these values by the stride kernel
 * (`IAutoMovieMotionStride`). A gait is described by each foot's touchdown
 * phase and duty factor, Hildebrand's two variables (M. Hildebrand,
 * "Symmetrical gaits of horses", Science 150:701-708, 1965; "Analysis of
 * asymmetrical gaits", J. Mammal. 58:131-156, 1977). A gait is symmetrical when
 * each pair's two feet land half a stride apart; it then has no lead, and its
 * trunk rises and falls twice a stride. An asymmetrical gait (a canter, a
 * gallop) is leaded: its right lead mirrors the left phases, and its trunk
 * oscillates once a stride. Both follow from `phases`, so a gait's name never
 * changes how it is read.
 *
 * Speeds are metres per second and times seconds at the `reference` height.
 * Unless `scaling` is `absolute`, a body of another height reads the table at
 * equal Froude number: speeds scale by `sqrt(h / reference)` and times by the
 * same factor (R. M. Alexander and A. S. Jayes, "A dynamic similarity
 * hypothesis for the gaits of quadrupedal mammals", J. Zool. 201:135-152,
 * 1983). The scaling is provisional for species whose rows were measured on one
 * height.
 *
 * @template Gait The species' closed gait vocabulary.
 * @template Effector The planting effectors' ids, as the entity declares them.
 * @template Pair The limb pairs' names, front to back.
 */
export interface IAutoMovieGaitTable<
  Gait extends string = string,
  Effector extends string = string,
  Pair extends string = "fore" | "hind",
> {
  /**
   * The planting effectors, each with its pair and side, at most one of a pair
   * on each side. The first is the reference foot, whose phase is 0 in every
   * gait. A mirrored lead swaps each limb with the one of its pair on the other
   * side, and a fore and a hind landing together form a diagonal pair when
   * their sides differ and a lateral pair when they match.
   */
  limbs: readonly IAutoMovieGaitTable.ILimb<Effector, Pair>[];

  /**
   * The gaits the speed chooses between, by increasing least speed. Adjacent
   * ranges may overlap; each gait after the first states its `change`.
   */
  order: readonly Gait[];

  /** Gaits taken only when named, with no `change`. Absent, none. */
  explicit?: readonly Gait[];

  /**
   * The explicit gait taken where the trajectory drives the entity backward, its
   * facing kept: a horse's rein-back, a rearward diagonal two-beat without
   * suspension (FEI Dressage Judging Manual 2024). Absent, the species does not
   * back, and a legged law refuses a trajectory leg driven in reverse.
   */
  backward?: Gait;

  /**
   * Collected gaits by the ordered gait each is collected out of. Above the
   * collected gait's range but within its parent's, the collected gait keeps
   * its fastest row. Absent, none.
   */
  collected?: Readonly<Partial<Record<Gait, Gait>>>;

  /** One definition for each ordered or explicit gait. */
  gaits: Readonly<Partial<Record<Gait, IAutoMovieGaitTable.IGait<Effector, Pair>>>>;

  /**
   * The withers height the rows were measured at, metres; positive. An absolute
   * table reads it as the default body height.
   */
  reference: number;

  /**
   * `absolute` keeps the rows' speeds and times at every height; absent, they
   * scale.
   */
  scaling?: "absolute";

  /**
   * The speed band each side of a change point that a gait holds before it
   * changes, metres per second at the reference height; nonnegative. It keeps a
   * speed hovering at a boundary from changing the gait every stride.
   */
  hysteresis: number;

  /** The share of the foot's travel each pair's top joint follows. */
  follow: IAutoMovieGaitTable.IPair<Pair>;
}

/** Companion types of {@link IAutoMovieGaitTable}. */
export namespace IAutoMovieGaitTable {
  /** One planting effector of the table. */
  export interface ILimb<
    Effector extends string = string,
    Pair extends string = "fore" | "hind",
  > {
    /** The effector's id. */
    effector: Effector;

    /** Its pair, such as the fore limbs, the hind or an insect's middle. */
    pair: Pair;

    /** Its side of the body. */
    side: "left" | "right";
  }

  /** One gait. */
  export interface IGait<
    Effector extends string = string,
    Pair extends string = "fore" | "hind",
  > {
    /**
     * The clock at measured speeds: nonempty, speeds strictly increasing. One
     * row admits one speed.
     *
     * @minItems 1
     */
    rows: readonly IAutoMovieGaitTable.IRow<Pair>[];

    /**
     * Each planting effector's touchdown as a share of the stride, in `[0, 1)`,
     * from the reference foot's touchdown: a Hildebrand footfall table. A
     * leaded gait gives its left lead.
     */
    phases: Readonly<Record<Effector, number>>;

    /**
     * How the gait is changed into from the one below it in `order`. Absent on
     * the slowest ordered gait and on explicit gaits.
     */
    change?: IAutoMovieGaitTable.IChange;

    /** The trunk's rise and fall in a stride, a share of the withers height. */
    bob: number;

    /** The head's pitch in a stride. */
    nod: IAutoMovieGaitTable.INod;

    /** The peak carpus and hock fold in the fore and hind swings, degrees. */
    fold: IAutoMovieGaitTable.IPair<Pair>;

    /** Each pair's mid-swing clearance, a share of the withers height. */
    lift: IAutoMovieGaitTable.IPair<Pair>;

    /**
     * Each pair's swing height as a point on the supporting cannon: 0 at the
     * fetlock, 1 at the carpus or hock. Present, it replaces `lift`.
     */
    elevation?: IAutoMovieGaitTable.IPair<Pair>;
  }

  /** The clock at one speed. */
  export interface IRow<Pair extends string = "fore" | "hind"> {
    /**
     * Speed, metres per second; positive.
     *
     * @exclusiveMinimum 0
     */
    speed: number;

    /**
     * One stride's duration, seconds; positive.
     *
     * @exclusiveMinimum 0
     */
    stride: number;

    /**
     * The stride time's spread, seconds; nonnegative and below `stride`. 0
     * gives one timing; a body's tempo moves the stride through it.
     *
     * @minimum 0
     */
    deviation: number;

    /**
     * Default ground contact, seconds; positive and below `stride`.
     *
     * @exclusiveMinimum 0
     */
    stance: number;

    /**
     * A hind foot's ground contact, seconds; positive and below `stride`.
     * Absent, the hind pair defaults to `stance`.
     *
     * @exclusiveMinimum 0
     */
    hindStance?: number;

    /**
     * Ground contact overrides by limb pair, in seconds. Each duration is
     * positive and below `stride`. An omitted hind duration uses `hindStance`
     * when supplied. Every other omitted duration uses `stance`.
     */
    stances?: Readonly<Partial<Record<Pair, number>>>;
  }

  /** A value for each pair of limbs, by the pair's name. */
  export type IPair<Pair extends string = "fore" | "hind"> = Record<
    Pair,
    number
  >;

  /** The head's nod in a stride. */
  export interface INod {
    /**
     * The pitch range, degrees; nonnegative.
     *
     * @minimum 0
     */
    range: number;

    /**
     * When it peaks: `support` highest at fore lift-off, `bob` with the trunk's
     * cycle, `lead` lowest at the leading fore foot's touchdown.
     */
    timing: "support" | "bob" | "lead";
  }

  /** How a gait is changed into from the one below. */
  export type IChange =
    | IAutoMovieGaitTableFroude
    | IAutoMovieGaitTableMass
    | IAutoMovieGaitTableSpeed
    | IAutoMovieGaitTableOverlap;
}
