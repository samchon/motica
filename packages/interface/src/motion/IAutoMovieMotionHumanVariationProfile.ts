import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/**
 * A body type whose proportions and gait differ from an able adult's
 * (`AutoMovieMotionHumanVariation.profile`).
 */
export interface IAutoMovieMotionHumanVariationProfile {
  /** The body type. */
  kind: "toddler" | "child" | "elderly" | "prosthetic" | "pregnant" | "obese";

  /** Age, years, for `toddler`, `child` and `elderly`; its middle when absent. */
  age?: number;

  /** The side a limb is replaced on, for `prosthetic`; the right when absent. */
  side?: AutoMovieHumanSide;

  /** Where the leg is replaced, for `prosthetic`; below the knee when absent. */
  level?: "belowKnee" | "aboveKnee";

  /**
   * Week of pregnancy, 1 to 42, for `pregnant`; 36 when absent.
   *
   * @minimum 1
   * @maximum 42
   */
  week?: number;

  /** Body mass index, kg/m², for `obese`; 35 when absent. */
  bmi?: number;
}
