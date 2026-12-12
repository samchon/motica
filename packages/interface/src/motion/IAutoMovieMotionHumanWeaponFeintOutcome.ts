/**
 * A feinted strike: the delivery is shown up to `share` of its way toward
 * the target and withdrawn, and the part emits `shown` at `at` instead of a
 * contact. The limb is offered up to the shown point, so a guard in its line
 * holds it where they meet instead of letting it pass through.
 */
export interface IAutoMovieMotionHumanWeaponFeintOutcome {
  /** The variant's tag. */
  type: "feint";

  /**
   * The share of the delivery shown, in (0, 1): 0.3 for a flinch of the
   * shoulder, 0.6 for a punch drawn back halfway to the target.
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 1
   */
  share: number;
}
