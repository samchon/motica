import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMoviePose } from "../pose/IAutoMoviePose";
import type { AutoMovieMotionHumanChannel } from "./AutoMovieMotionHumanChannel";
import type { IAutoMovieMotionHumanActionPlan } from "./IAutoMovieMotionHumanActionPlan";
import type { IAutoMovieMotionHumanFollow } from "./IAutoMovieMotionHumanFollow";
import type { IAutoMovieMotionHumanPerformerReader } from "./IAutoMovieMotionHumanPerformerReader";
import type { IAutoMovieMotionHumanPreparedTrackBase } from "./IAutoMovieMotionHumanPreparedTrackBase";
import type { IAutoMovieMotionHumanSegment } from "./IAutoMovieMotionHumanSegment";
import type { IAutoMovieMotionWeaponContact } from "./IAutoMovieMotionWeaponContact";

/**
 * A body's posture by the action second, for a motion that is a function of
 * time and not a curve of keys. The evaluator writes its root and joints with
 * the body's tracks and closes its limb goals at its goals' track, on the body
 * as the trunk's tracks leave it.
 */
export interface IAutoMovieMotionHumanPreparedPosture
  extends IAutoMovieMotionHumanPreparedTrackBase {
  /** The variant's tag. */
  type: "posture";

  /** Its name, unique in the motion, by which its goals' track names it. */
  name: string;

  /** Its place among the motion's posture tracks, taken as they are ordered. */
  slot: number;

  /**
   * Whether it is read after the trunk's tracks listed before it, as a part
   * over a base is; a base's is read first.
   */
  over: boolean;

  /** The channels it writes. */
  channels: readonly AutoMovieMotionHumanChannel[];

  /**
   * The written channels the motion uses, which a hand carrying a prop gives
   * way to; an arm it only hangs or swings is left out.
   */
  driven: readonly AutoMovieMotionHumanChannel[];

  /** Channels whose authored entry replaces the overlay's arrival fade. */
  enteredChannels?: readonly AutoMovieMotionHumanChannel[];

  /**
   * The action seconds over which nothing a leg's fit reads moves; none when
   * absent.
   */
  legsStill?: {
    /** First action second, inclusive. */
    start: number;

    /** Last action second, exclusive. */
    end: number;
  };

  /**
   * The channels that follow another performer live, each over its own action
   * seconds; none when absent.
   */
  follows?: readonly IAutoMovieMotionHumanFollow[];

  /**
   * The posture, with its limbs' and digits' goals, at an action second: an
   * index and arithmetic over what its preparation solved, the same in any
   * reading order.
   */
  read: IAutoMovieMotionHumanActionPlan.Read;

  /** Prepare a channel demand for reads of the posture. */
  prepareRead?: IAutoMovieMotionHumanActionPlan["preparePosture"];

  /** The base plan's balance window, or null when it disables balance. */
  balanceWindow?: IAutoMovieMotionHumanActionPlan["balanceWindow"];

  /** The base plan's physical window, or null when it disables that phase. */
  physicalWindow?: IAutoMovieMotionHumanActionPlan["physicalWindow"];

  /**
   * The action seconds over which its posture is one and the same; none when
   * absent.
   */
  still?: {
    /** First action second, inclusive. */
    start: number;

    /** Last action second, exclusive. */
    end: number;
  };

  /**
   * Write joints already in their displayed frame over the pose displayed, last
   * of all; none when absent.
   *
   * @param t The action second.
   * @param pose The pose displayed.
   * @returns The pose, or none where it writes nothing.
   */
  placed?: (t: number, pose: IAutoMoviePose) => IAutoMoviePose | undefined;

  /**
   * Prepare the writer on the completed action.
   *
   * A successful omission leaves the authored posture unchanged. A refused
   * placement supplies no writer and reports its findings to the performance.
   */
  preparePlaced?: (
    person: IAutoMovieMotionHumanSegment.IPerson,
    segment: IAutoMovieMotionHumanSegment,
  ) => IAutoMovieResult<
    IAutoMovieMotionHumanPreparedPosture.IPlacement | undefined,
    IAutoMovieMotionError,
    null
  >;

  /**
   * The posture's readers under the contacts that stopped the action's weapons,
   * for an action that shows its own dwell and recoil; a stopped limb holds its
   * contact when absent.
   *
   * @param contacts The contacts so far, in time order.
   * @returns The complete reader and optional channel-demand preparation.
   */
  stop?: (
    contacts: readonly IAutoMovieMotionWeaponContact[],
  ) => IAutoMovieMotionHumanPreparedPosture.IReads;

  /**
   * Verify the action's contacts with other performers on what is displayed,
   * once every action is prepared.
   *
   * @param prepareBones Prepares a displayed bone demand on the film clock.
   * @param interval The film seconds the placed action plays, both included.
   * @param translation The world motion of a complete rigid display over
   *   the requested half-open film window, when its prepared cells certify it. An
   *   anchor selects an earlier placed action instead of this action.
   */
  verifyDisplayed?: (
    prepareBones: IAutoMovieMotionHumanPerformerReader["prepareBones"],
    interval: IAutoMovieMotionHumanActionPlan.IDisplayedInterval,
    translation?: (
      window: IAutoMovieMotionHumanActionPlan.IDisplayedInterval,
      anchor?: string,
    ) => IAutoMovieMotionHumanPreparedPosture.IRigidTranslation | undefined,
  ) => readonly IAutoMovieMotionError[] | undefined;
}

/** Related types for the prepared posture track. */
export namespace IAutoMovieMotionHumanPreparedPosture {
  /** World translation up to a constant position over one certified film window. */
  export interface IRigidTranslation {
    /** One affine or quadratic cell, or the minimum-jerk cells the window touches. */
    readonly cells: readonly [
      first: IRigidTranslationCell,
      ...following: IRigidTranslationCell[],
    ];
  }

  /** A directly prepared world root cell used in a rigid display proof. */
  export interface IRigidTranslationCell {
    /** Film second at the polynomial's origin. */
    readonly origin: number;

    /** Coefficient of elapsed film seconds from the origin, world metres per second. */
    readonly linear: IAutoMovieVector3;

    /** Coefficient of squared elapsed seconds, half the world acceleration. */
    readonly quadratic: IAutoMovieVector3;

    /** The higher powers and closing film second of a single minimum-jerk cell. */
    readonly minimumJerk?: IMinimumJerkTranslation;
  }

  /** The moving terms above degree two in a directly prepared root stop cell. */
  export interface IMinimumJerkTranslation {
    /** Last second of the cell on the film clock. */
    readonly end: number;

    /** World root position at the origin, for comparing body separation across stops. */
    readonly position: IAutoMovieVector3;

    /** Coefficients of the third, fourth and fifth powers of seconds from the origin. */
    readonly terms: readonly [
      cubic: IAutoMovieVector3,
      quartic: IAutoMovieVector3,
      quintic: IAutoMovieVector3,
    ];
  }

  /** Operations supplied by a trajectory prepared on the placed action. */
  export interface IPlacement {
    /** Write the prepared joints after composing the displayed pose. */
    readonly placed: NonNullable<IAutoMovieMotionHumanPreparedPosture["placed"]>;

    /** Read the underlying posture without the goals supplied by the writer. */
    readonly read?: IAutoMovieMotionHumanPreparedPosture["read"];
  }

  /** The complete and channel-specific readers of one resolved posture. */
  export type IReads = Pick<
    IAutoMovieMotionHumanPreparedPosture,
    "read" | "prepareRead"
  >;
}
