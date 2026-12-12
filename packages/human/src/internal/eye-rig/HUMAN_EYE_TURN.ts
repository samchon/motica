/**
 * How far the eye turns at the full gaze channels, degrees.
 *
 * Source: Epic Games, MetaHuman DNA Calibration (8297ff1), the rotation of
 * `FACIAL_L_Eye` and `FACIAL_R_Eye` at `CTRL_C_eye` `eyeLookDown*`,
 * `eyeLookUp*`, `eyeLookLeft*` and `eyeLookRight*` at one, decomposed on the
 * eye's clinical axes (flexion down, twist toward the model's left) and
 * averaged over the left eye and the mirrored right one; the two sides agree
 * within 0.2 degrees. The turn is linear in the control, so these are also
 * the gaze ranges and the eye's range of motion.
 */
export const HUMAN_EYE_TURN = {
  /** Flexion at `eyeLookDown*`, the gaze down. */
  down: 39.89,
  /** Negated flexion at `eyeLookUp*`, the gaze up. */
  up: 29.74,
  /** Twist away from the nose, the gaze out. */
  outer: 42.35,
  /** Twist toward the nose, the gaze in. */
  inner: 37.59,
} as const;
