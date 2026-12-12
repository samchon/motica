import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionContactFreedom } from "./IAutoMovieMotionContactFreedom";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanGymnastics } from "./IAutoMovieMotionHumanGymnastics";

/** A hammer thrower's heel-ball turns with a held or mimed handle. */
export interface IAutoMovieMotionHumanHammerTurn {
  /** The lead foot that turns from its heel to its ball. */
  pivot: AutoMovieHumanSide;

  /** The wind-up before the first pivot. */
  windup: IAutoMovieMotionHumanGymnastics.IBeat;

  /** The successive whole turns with their actual sole targets. */
  turns: readonly IAutoMovieMotionHumanHammerTurn.ITurn[];

  /** Open the hands and release the implement on the final turn's completion. */
  release?: boolean;

  /** The entered hammer and its supporting hand site. Omit to rehearse. */
  implement?: IAutoMovieMotionHumanHammerTurn.IImplement;

  /** The authored return to balance after the final turn. */
  recovery: IAutoMovieMotionHumanGymnastics.IBeat;
}

/** Contact records of {@link IAutoMovieMotionHumanHammerTurn}. */
export namespace IAutoMovieMotionHumanHammerTurn {
  /** A lead hand carries the hammer and the opposite hand supports it. */
  export interface IImplement {
    /** The held hammer's subject. */
    prop: string;

    /** The carrying hand. When absent, read it from the entered hold. */
    hand?: AutoMovieHumanSide;

    /** The site on the handle that the other hand closes on. */
    support: string;

    /** The permitted grip motion while the hand supports the handle. */
    freedom: IAutoMovieMotionContactFreedom;
  }

  /** A timed pose and its independent bearing point. */
  export interface IPlant extends IAutoMovieMotionHumanGymnastics.IBeat {
    /** Where the pivot socket or returning sole bears in the world. */
    target: IAutoMovieMotionFrameTarget;
  }

  /** A heel pivot, ball pivot and free-foot placement in one complete turn. */
  export interface ITurn {
    /** Hold the lead heel at this point through the first phase. */
    heel: IPlant;

    /** Transfer the lead foot to its ball and continue the turn. */
    ball: IPlant;

    /** Plant the returning foot and finish the turn on both supports. */
    plant: IPlant;
  }
}
