/**
 * A slider driven by a crank through a rod, in closed form: `r cos θ + sqrt(l²
 * − (r sin θ − e)²)` less its value at the crank's dead centre.
 */
export interface IAutoMovieJointCouplingCrankSlider {
  /** The variant. */
  type: "crankSlider";

  /** The link whose joint turns the crank. */
  leader: string;

  /**
   * The crank's throw, metres, positive.
   *
   * @exclusiveMinimum 0
   */
  crank: number;

  /** The rod's length, metres, above the crank and the offset together. */
  rod: number;

  /** The slider's line from the crank's axis, metres; 0 when absent. */
  offset?: number;

  /** The crank's value where the slider is farthest, degrees; 0 absent. */
  dead?: number;

  /**
   * Whether a pose may set the slider and derive the crank, on the half turn
   * after the dead centre; false when absent.
   */
  reversible?: boolean;
}
