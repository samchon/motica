import type { AutoMovieTextureMediaType } from "./AutoMovieTextureMediaType";

/** Media discriminator and dimensions inferred from recognized image headers. */
export interface IAutoMovieTextureImageFacts {
  /** Media type recognized from supported header bytes. */
  mediaType: AutoMovieTextureMediaType;

  /**
   * Pixel width, a positive integer.
   *
   * @exclusiveMinimum 0
   */
  width: number;

  /**
   * Pixel height, a positive integer.
   *
   * @exclusiveMinimum 0
   */
  height: number;
}
