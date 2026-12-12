import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";

/**
 * Devotional acts composed from shipped actions: the sign of the cross, a
 * genuflection and a kneeling prayer. Each appends shipped touch, kneel and
 * gesture actions to the performer's chain, so they are fitted, refused and
 * checked as those actions are.
 *
 * The sign of the cross touches the forehead, the sternum and both shoulders
 * with the fingertips, in that order; the Latin rite crosses the shoulders left
 * then right, the Byzantine rite right then left. A genuflection bends the
 * right knee to the floor and rises at once (General Instruction of the Roman
 * Missal, no. 274); a signed one plays the sign of the cross before it. A
 * kneeling prayer kneels on both knees with the palms together before the
 * chest for the authored hold, then rises. The ritual law owns the timings:
 * the touch hold, the site and the genuflection hold (provisional).
 */

/** The parameter types of the Ritual methods. */
export namespace IAutoMovieMotionHumanRitual {
  /**
   * Which shoulder the sign of the cross touches first: the Latin rite's left
   * or the Byzantine rite's right.
   */
  export type IRite = "latin" | "byzantine";

  /** The self regions the sign of the cross touches. */
  export type ICrossRegion =
    | "forehead"
    | "sternum"
    | "shoulderLeft"
    | "shoulderRight";

  /** The parameters of making the sign of the cross. */
  export interface ISignOfCross {
    /** The signing hand; the right when absent. */
    hand?: AutoMovieHumanSide;

    /** The shoulder order; the Latin rite when absent. */
    rite?: IRite;
  }

  /**
   * The parameters of `genuflect`. A genuflection signed with the cross plays
   * `signOfCross` before it.
   */
  export interface IGenuflect {
    /** How it is performed. */
    manner?: IAutoMovieMotionManner;
  }

  /** The parameters of a kneeling prayer. */
  export interface IKneelingPrayer {
    /** Seconds kneeling in prayer. */
    hold: number;
  }
}
