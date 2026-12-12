import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * A camera at one point looking at another, in world metres; its text is
 * `x,y,z:tx,ty,tz`, optionally followed by `@ortho=<metres per pixel>` and
 * `@up=x,y,z`, so every camera a record keeps can be written as a fixed view
 * that draws it again.
 */
export interface IAutoMovieInspectionViewFixed {
  /** Discriminant. */
  type: "fixed";

  /** Camera position, world metres. */
  position: IAutoMovieVector3;

  /** Point looked at, world metres, distinct from `position`. */
  target: IAutoMovieVector3;

  /**
   * Metres of world one picture pixel spans for an orthographic camera,
   * positive; null for the subject's perspective lens.
   *
   * @exclusiveMinimum 0
   */
  metresPerPixel: number | null;

  /**
   * Up direction of the picture, a world direction not parallel to the line
   * of sight; null for world `+Y`.
   */
  up: IAutoMovieVector3 | null;
}
