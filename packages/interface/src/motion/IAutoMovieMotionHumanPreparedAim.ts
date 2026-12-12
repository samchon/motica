import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieMotionHumanPreparedTrackBase } from "./IAutoMovieMotionHumanPreparedTrackBase";

/**
 * A chain turned toward a live input, in one closed-form pass over its bones:
 * a gaze or an aimed limb.
 */
export interface IAutoMovieMotionHumanPreparedAim
  extends IAutoMovieMotionHumanPreparedTrackBase {
  /** The variant's tag. */
  type: "aim";

  /** The live input aimed at. */
  input: string;

  /** The chain from its root to the bone aimed, whose weight is 1. */
  chain: readonly IAutoMovieMotionHumanPreparedAim.ILink[];

  /** The aimed axis in the last bone's own frame, unit length. */
  axis: IAutoMovieVector3;

  /**
   * The point the axis leaves from, in the last bone's own frame, metres: a
   * held prop's site. The bone's own origin when absent.
   */
  point?: IAutoMovieVector3;
}

/** Data for a prepared aim chain. */
export namespace IAutoMovieMotionHumanPreparedAim {
  /** A bone's own share of the aim. */
  export interface ILink {
    /** The bone turned. */
    bone: AutoMovieHumanoidBone;

    /**
     * The bone's share of the turn, in [0, 1].
     *
     * @minimum 0
     * @maximum 1
     */
    weight: number;
  }
}
