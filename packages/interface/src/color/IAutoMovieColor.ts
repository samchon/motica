/**
 * A linear-RGB color with optional alpha, the canonical value for materials,
 * lights, fog, backgrounds and tints.
 *
 * Components are linear numbers in `[0, 1]`, as glTF `baseColorFactor` consumes
 * them, not sRGB-gamma encoded. Derive `hex` with `linearColorToSrgbHex` and
 * decode swatches with `srgbHexToLinearColor`; never paste sRGB values into
 * `r`, `g` or `b` unconverted. Validation refuses a `hex` that disagrees with
 * the triple, ignoring letter case, and never alters the channels.
 *
 * Reference: glTF 2.0 `pbrMetallicRoughness.baseColorFactor`; CSS Color Module
 * Level 4.
 */
export interface IAutoMovieColor {
  /**
   * Linear red, `[0, 1]`.
   *
   * @minimum 0
   * @maximum 1
   */
  r: number;

  /**
   * Linear green, `[0, 1]`.
   *
   * @minimum 0
   * @maximum 1
   */
  g: number;

  /**
   * Linear blue, `[0, 1]`.
   *
   * @minimum 0
   * @maximum 1
   */
  b: number;

  /**
   * Linear alpha in `[0, 1]`, `1` fully opaque. Null when the slot ignores
   * opacity, such as a light or emissive color, distinct from `0`.
   *
   * @minimum 0
   * @maximum 1
   */
  a: number | null;

  /**
   * Optional sRGB `#RRGGBB` label for humans and LLMs, or `null`. Derive it
   * with `linearColorToSrgbHex`; validation refuses a label that disagrees with
   * the triple, ignoring letter case.
   */
  hex: string | null;
}
