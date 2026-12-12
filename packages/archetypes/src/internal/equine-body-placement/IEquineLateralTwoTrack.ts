import type { EquineLateralSide } from "./EquineLateralSide";
import type { EquineLateralTwoTrackKind } from "./EquineLateralTwoTrackKind";

/** Leg-yielding or half-pass on a straight leg at an authored angle. */
export interface IEquineLateralTwoTrack {
  /** Selects this figure and names it: `leg-yield` or `half-pass`. */
  kind: EquineLateralTwoTrackKind;
  /** The side the horse moves toward relative to its body. */
  toward: EquineLateralSide;
  /**
   * Degrees between the body heading and the travel heading, above 0 and at
   * most `MAXIMUM`.
   *
   * @exclusiveMinimum 0
   */
  angle: number;
  /**
   * Seconds of the entry and of the recovery, positive.
   *
   * @exclusiveMinimum 0
   */
  blend: number;
}
