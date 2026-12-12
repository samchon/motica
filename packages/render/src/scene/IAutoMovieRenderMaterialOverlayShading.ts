import * as THREE from "three";

/** One overlay with its images decoded. */
export interface IAutoMovieRenderMaterialOverlayShading {
  /** SRGB colour, coverage in alpha. */
  color: THREE.Texture;

  /** Whether the colour tints the base colour or replaces it. */
  blend: "multiply" | "replace";

  /** Linear factors on the image's colour. */
  colorFactor: IAutoMovieRenderMaterialOverlayShading.IColorFactor;

  /** Roughness where it covers, or `null` to keep the material's. */
  roughness: number | null;

  /** Tangent-space normal map, or `null`. */
  normal: THREE.Texture | null;

  /** Factor on the normal map's slopes. */
  normalScale: number;

  /**
   * Factor on the coverage and the slopes, `[0, 1]`.
   *
   * @minimum 0
   * @maximum 1
   */
  strength: number;
}

/** The colour factors of an overlay's shading. */
export namespace IAutoMovieRenderMaterialOverlayShading {
  /** Linear factors on the overlay image's colour channels. */
  export interface IColorFactor {
    /** Linear factor on the red channel. */
    r: number;

    /** Linear factor on the green channel. */
    g: number;

    /** Linear factor on the blue channel. */
    b: number;
  }
}
