import type { IAutoMovieMotionHumanClimbLadder } from "./IAutoMovieMotionHumanClimbLadder";

/** A ladder climbed rung by rung, with the access onto or off a landing. */
export interface IAutoMovieMotionHumanBaseClimbLadder {
  /** The variant's tag. */
  type: "ladder";

  /** The ladder's prop subject. */
  ladder: string;

  /**
   * Rungs climbed, a whole number other than 0; negative climbs down.
   *
   * @multipleOf 1
   */
  rungs: number;

  /** The landing stepped onto or off; none when absent. */
  landing?: IAutoMovieMotionHumanClimbLadder.ILanding;

  /** Whether the hands hold the rungs or the rails; `rungs` when absent. */
  grips?: "rungs" | "rails";
}
