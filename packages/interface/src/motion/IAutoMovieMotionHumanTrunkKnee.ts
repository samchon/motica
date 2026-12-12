/**
 * A crouch's depth as the knee's flexion at its lowest pose.
 *
 * The shank tilts forward by the crouching ankle's dorsiflexion (the
 * defaults' `crouch.ankle`, 28 degrees, the most measured while crouching;
 * Hyodo et al. 2017, Braz J Phys Ther 21:159), no more than the ankle's
 * range, plus the heel lift when the heels
 * are up, and the thigh takes the rest of the knee flexion, so the hip
 * joints' place over the ankles follows from the leg's two lengths. On the
 * way down the shank and the thigh tilt together by the descent's share, so
 * the heel stays down until the ankle reaches its range and then rises about
 * the toes' joint by the rest: the heel-off of a range-limited ankle.
 */
export interface IAutoMovieMotionHumanTrunkKnee {
  /** The variant. */
  type: "knee";

  /**
   * The knee's flexion at the lowest pose, degrees; positive.
   *
   * @exclusiveMinimum 0
   */
  degrees: number;

  /**
   * `flat` keeps the heels down; `up` lifts them about the toes' joint by
   * the defaults' `crouch.heel` at the lowest pose (30 degrees,
   * provisional). `flat` when absent.
   */
  heels?: "flat" | "up";
}
