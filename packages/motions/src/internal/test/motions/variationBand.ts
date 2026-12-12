import { HUMAN_VARIATION_DRAW_TRUNCATE } from "../../seeded-variation/HUMAN_VARIATION_DRAW_TRUNCATE";
import { HUMAN_VARIATION_STYLE } from "../../seeded-variation/HUMAN_VARIATION_STYLE";

/**
 * The values a declared range's draw may take at a proficiency, read from the
 * range's own figures so a test bounds a plan's reported draw independently
 * of it: the value at the proficiency `p` on the range's axis
 * (`novice + (elite − novice) · smoothstep(p)`), times one plus or minus the
 * coefficient of variation there scaled by the widest combined draw. The
 * style and instance draws are each truncated at
 * `HUMAN_VARIATION_DRAW_TRUNCATE` standard deviations and weighed by the
 * square roots of the style share `s` and of `1 − s`, so their sum lies within
 * `TRUNCATE (√s + √(1 − s))`.
 *
 * @param p The proficiency on the range's axis, in [0, 1].
 * @param novice The range's novice value.
 * @param elite The range's elite value.
 * @param scatter The range's novice and elite coefficients of variation.
 * @param style The range's style share; the default share when absent.
 * @returns The least and the greatest value a draw may take.
 */
export function variationBand(
  p: number,
  novice: number,
  elite: number,
  scatter: readonly [novice: number, elite: number],
  style: number = HUMAN_VARIATION_STYLE,
): readonly [number, number] {
  const share: number = p * p * (3 - 2 * p);
  const mean: number = novice + (elite - novice) * share;
  const cv: number = scatter[0] + (scatter[1] - scatter[0]) * share;
  const widest: number =
    HUMAN_VARIATION_DRAW_TRUNCATE * (Math.sqrt(style) + Math.sqrt(1 - style));
  return [mean * (1 - cv * widest), mean * (1 + cv * widest)];
}
