import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { AutoMovieMotionHumanChannel } from "./AutoMovieMotionHumanChannel";
import type { IAutoMovieHumanLimbGoal } from "./IAutoMovieHumanLimbGoal";
import type { IAutoMovieMotionHumanActionPlan } from "./IAutoMovieMotionHumanActionPlan";
import type { IAutoMovieMotionHumanArmCarry } from "./IAutoMovieMotionHumanArmCarry";
import type { IAutoMovieMotionHumanArmPlanned } from "./IAutoMovieMotionHumanArmPlanned";
import type { IAutoMovieMotionHumanArmTrajectory } from "./IAutoMovieMotionHumanArmTrajectory";
import type { IAutoMovieMotionHumanContactWindow } from "./IAutoMovieMotionHumanContactWindow";
import type { IAutoMovieMotionHumanEvaluation } from "./IAutoMovieMotionHumanEvaluation";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPrimitiveSampledReads } from "./IAutoMovieMotionHumanPrimitiveSampledReads";
import type { IAutoMovieMotionWeaponPath } from "./IAutoMovieMotionWeaponPath";

/**
 * A posture writer for the channels it claims over an action window.
 *
 * The composition supplies the posture from the base and earlier writers at
 * the action second. It takes the claimed channels and any channels named in
 * `plays` from the result. A writer can prepare from its prefix posture and
 * resolve dependencies on placed performers before subsequent reads.
 */
export interface IAutoMovieMotionHumanPrimitive {
  /** The admitted goal movement selected while preparing this primitive. */
  armChoice?: IAutoMovieHumanLimbGoal.IPreparedChoice;

  /** A member of an arm group solved on the first member's preceding posture. */
  armPlan?: IAutoMovieMotionHumanPrimitive.IArmPlan;

  /** The channels it writes. */
  channels: readonly AutoMovieMotionHumanChannel[];

  /**
   * Compose this primitive after the arms, including when it writes only a
   * hand. A prepared movement that fits the fingers on the transported wrist
   * needs the arm writers in its preceding posture. Other primitives use the
   * usual channel order.
   */
  afterArms?: true;

  /**
   * Hand channels whose fingers it plays over its window after the hands' own
   * primitives: a planned arm's finger state, which its plan carries in joint
   * space and the composition plays unchanged, as MoveIt's grasp carries its
   * `grasp_posture` for execution (`moveit_msgs/Grasp`). The composition takes
   * these channels from what `write` returns as well as the claimed ones, so a
   * write that leaves a played hand as it found it keeps the hand's own
   * primitive. They do not conflict with a primitive that claims them. Absent,
   * it plays none.
   */
  plays?: readonly AutoMovieMotionHumanChannel[];

  /**
   * Channels whose values determine the claimed output at the written second,
   * including a claimed channel when its previous values are added or
   * preserved. Omission means every channel. A writer with time-dependent
   * branches lists their channel sets up front and selects one at each second.
   * Fields merely copied outside the claim are not reads.
   */
  reads?:
    | readonly AutoMovieMotionHumanChannel[]
    | IAutoMovieMotionHumanPrimitiveSampledReads;

  /**
   * Whether its writer follows another performer live (an arm that tracks a
   * partner's region a feedback delay earlier), so the composed plan names its
   * channels (`IAutoMovieMotionHumanActionPlan.follows`). Absent, it follows no
   * one.
   */
  follows?: boolean;

  /** Seconds since the action's start from which it writes. */
  start: number;

  /** Seconds since the action's start until which it writes; at or after `start`. */
  end: number;

  /** Contact windows it makes, shares of the action's duration. */
  contacts?: readonly IAutoMovieMotionHumanContactWindow[];

  /** Striking surfaces it moves on free paths. */
  weapons?: readonly IAutoMovieMotionWeaponPath[];

  /**
   * The posture with this primitive's channels written.
   *
   * @param posture The posture so far at this second.
   * @param t Seconds since the action's start, in [`start`, `end`].
   * @param before The posture so far at any second of the action: the base and
   *   earlier primitives, optionally restricted to explicitly requested
   *   channels. A movement planned once over its span reads it, so its plan is
   *   a constant of the action; absent where no action composes the primitive.
   * @param projection Optional genuine same-body direct ROM projector, used
   *   only for actual current solves during this write.
   * @param evaluation The explicit context of the evaluation this write is part
   *   of, the composed plan's own; passed on unchanged to any plan or primitive
   *   the write reads, never retained.
   * @returns The posture; fields outside the claimed channels are ignored.
   */
  write(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
    before?: IAutoMovieMotionHumanPrimitive.Reader,
    projection?: IAutoMovieMotionHumanPosture.Projection,
    evaluation?: IAutoMovieMotionHumanEvaluation,
  ): IAutoMovieMotionHumanPosture;

  /**
   * Plan what is planned once over the primitive's span, when its action is
   * planned: the composer calls it once, in the order it writes, before any
   * posture is read, so no pose read plans and a plan that cannot be made
   * refuses the action, not a frame of it. None for a primitive that plans
   * nothing.
   *
   * @param before The posture so far at any second of the action, as `write` is
   *   given it.
   * @returns The primitive with its planned writer.
   */
  prepare?(before: IAutoMovieMotionHumanPrimitive.Reader): IAutoMovieMotionHumanPrimitive;

  /**
   * Solve what the primitive reads of other performers over its span once the
   * performance has placed every action: the composed plan's `prepare`
   * (`IAutoMovieMotionHumanActionPlan.prepare`) calls it, in the order the
   * primitives write. Until then `write` reads them as the placed performance
   * shows them; from then on it evaluates only what this solved. None for a
   * primitive that reads nobody.
   *
   * @param before The posture so far at any second of the action, as `write` is
   *   given it.
   * @param base The placed base, including any prepared source goals it exposes.
   * @returns The primitive prepared on the placed prefix, or `null` with the
   *   trajectory findings when no writer can be placed.
   */
  ready?(
    before: IAutoMovieMotionHumanPrimitive.Reader,
    base: IAutoMovieMotionHumanActionPlan,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrimitive, IAutoMovieMotionError, null>;
}

/**
 * Dependency-aware readers of the posture preceding a primitive.
 *
 * A Reader's action-local second and optional channel set identify the prefix
 * values its consumer may inspect. Omission requests the whole posture;
 * preparation and writing share this same borrowed-result rule.
 */
export namespace IAutoMovieMotionHumanPrimitive {
  /** The authored group and this member's place in its declaration order. */
  export interface IArmPlan {
    /** The authored group, shared by identity among its members. */
    group: IAutoMovieMotionHumanArmPlanned.ITogether;

    /** This member's place in the group's declaration order. */
    member: number;

    /** This member's carry. */
    carry: IAutoMovieMotionHumanArmCarry.ICarry;

    /**
     * Solves the group's trajectories on the posture before its first staged
     * member and binds this member's played trajectory.
     *
     * A member without it only contributes its carry to the group's solve.
     */
    stage?: {
      /**
       * Solve every member's trajectory on `before`, the posture before the
       * first staged member, given all the members' carries.
       */
      solve(
        before: Reader,
        members: readonly IAutoMovieMotionHumanArmCarry.ICarry[],
      ): IAutoMovieResult<
        readonly IAutoMovieMotionHumanArmTrajectory.Played[],
        IAutoMovieMotionError,
        readonly (IAutoMovieMotionHumanArmTrajectory.Played | undefined)[] | null
      >;

      /** Bind this member's played trajectory into its primitive. */
      bind(played: IAutoMovieMotionHumanArmTrajectory.Played): IAutoMovieMotionHumanPrimitive;
    };
  }

  /**
   * Read a prefix at action-local seconds. With `channels`, only those channels
   * are valid; omitted channels request them all. Optional FK/ROM arguments
   * borrow genuine same-body metadata only for this synchronous query. The
   * returned posture is borrowed and must not be mutated.
   */
  export type Reader = (
    t: number,
    channels?: readonly AutoMovieMotionHumanChannel[],
    projection?: IAutoMovieMotionHumanPosture.Projection,
    evaluation?: IAutoMovieMotionHumanEvaluation,
  ) => IAutoMovieMotionHumanPosture;
}
