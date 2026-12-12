import type { AutoMovieToneMapping } from "../cinematics/AutoMovieToneMapping";

/**
 * Admitted raster, shadow and beauty-color configuration that changes render
 * cost and target identity.
 */
export interface IAutoMovieRenderTargetSettings {
  /**
   * Drawing-buffer width in pixels, a positive safe integer.
   *
   * @type int64
   * @minimum 1
   * @maximum 9007199254740991
   */
  width: number;

  /**
   * Drawing-buffer height in pixels, a positive safe integer.
   *
   * @type int64
   * @minimum 1
   * @maximum 9007199254740991
   */
  height: number;

  /** Device pixel ratio applied to the drawing buffer, finite and above zero. */
  pixelRatio: number;

  /** Whether shadow maps are rendered at all. */
  shadows: boolean;

  /** Deterministic shadow-filter family, or `none` when shadows are off. */
  shadowType: "none" | "pcf" | "vsm";

  /** Beauty-pass tone-mapping curve. */
  toneMapping: AutoMovieToneMapping;

  /** Renderer exposure multiplier, finite and above zero. */
  exposure: number;
}
