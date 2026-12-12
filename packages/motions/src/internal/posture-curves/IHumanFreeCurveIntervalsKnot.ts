import type { IHumanFreeCurveFitAnchor } from "./IHumanFreeCurveFitAnchor";

/**
 * One knot: a phase and the anchor its correction reached there.
 */
export interface IHumanFreeCurveIntervalsKnot {
  /**
   * The phase, in [0,1].
   *
   * @minimum 0
   * @maximum 1
   */
  ratio: number;

  /**
   * The anchor at it.
   */
  anchor: IHumanFreeCurveFitAnchor;
}
