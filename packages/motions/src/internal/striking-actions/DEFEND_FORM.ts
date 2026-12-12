/**
 * The defences' geometric shares, all provisional (missing: measured boxing
 * and kickboxing defence geometry by skill; IBA coaching manual pp. 57 to 67
 * describes the shapes only):
 *
 * - `slipMargin`: metres the head clears the fist's edge by in a slip or a
 *   sway, beyond its own radius and the fist's.
 * - `checkOut`: degrees a check's raised thigh turns out from straight ahead
 *   toward the attacked side; the knee rises a thigh's length from its hip
 *   joint, level with it.
 * - `checkFold`: degrees a check's knee flexes from the thigh's line, so the
 *   shank hangs plumb under the level thigh to take the kick on the shin.
 * - `parryAt`: the share of the forearm ahead of the struck region where a
 *   parry meets the fist.
 * - `blockAt`: the share of the forearm from the elbow a high block braces
 *   beside the temple.
 */
export const DEFEND_FORM = {
  slipMargin: 0.05,
  checkOut: 24,
  checkFold: 90,
  parryAt: 1,
  blockAt: 0.5,
} as const;
