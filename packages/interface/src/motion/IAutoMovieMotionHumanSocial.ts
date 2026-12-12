import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieMotionHumanArmWrestle } from "./IAutoMovieMotionHumanArmWrestle";
import type { IAutoMovieMotionMeeting } from "./IAutoMovieMotionMeeting";

/**
 * Things two people do together or to each other in company, as rows of shipped
 * actions and as mutual records over them (`AutoMovieMotionHumanChain.mutual`). Register the
 * rows a film uses.
 */
export namespace IAutoMovieMotionHumanSocial {
  /** The shared parameters of `toast`. */
  export interface IToast {
    /** Each role's held glass, by its prop id; mimed with fists when absent. */
    glasses?: Record<"host" | "guest", string>;

    /** Film seconds the clink is held over. */
    window?: IAutoMovieMotionMeeting.IWindow;
  }

  /** The shared parameters of `armWrestle`. */
  export interface IArmWrestle extends IAutoMovieMotionHumanArmWrestle.IContest {
    /** Finite elbow pads keyed by the role each receives. */
    pads?: Partial<
      Record<
        "one" | "other",
        IAutoMovieMotionHumanArmWrestle.IParamsPad
      >
    >;

    /** The role that pins the other. */
    winner: "one" | "other";

  }

  /** The shared parameters of `toastOfFour`. */
  export interface IToastOfFour {
    /** Each role's held glass, by its prop id; mimed with fists when absent. */
    glasses?: Record<"host" | "guest" | "third" | "fourth", string>;

    /** The one world point all four glasses come to, metres. */
    at?: IAutoMovieVector3;
  }
}
