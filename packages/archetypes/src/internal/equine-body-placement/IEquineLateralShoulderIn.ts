import type { EquineLateralSide } from "./EquineLateralSide";

/**
 * Shoulder-in on a straight leg: the forehand brought in so three tracks
 * show.
 */
export interface IEquineLateralShoulderIn {
  /** Selects this figure: shoulder-in. */
  kind: "shoulder-in";
  /**
   * The side the horse moves toward relative to its body; the bend, and so
   * the inside, is the other side.
   */
  toward: EquineLateralSide;
  /**
   * Seconds of the entry from straight travel at the leg's start and of the
   * recovery at its end, positive.
   *
   * @exclusiveMinimum 0
   */
  blend: number;
}
