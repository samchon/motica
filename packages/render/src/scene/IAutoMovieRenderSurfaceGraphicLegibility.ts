/**
 * How one mounted surface graphic reads through a delivery camera at the
 * current pose: whether its whole rectangle is in frame, how squarely it faces
 * the camera and how many pixels it spans.
 */
export interface IAutoMovieRenderSurfaceGraphicLegibility {
  /** Whether the scene holds the graphic's mounted root. */
  found: boolean;

  /**
   * Whether all four corners lie inside the camera's frame and depth range,
   * with the printed side toward the camera.
   */
  inFrame: boolean;

  /**
   * Cosine between the printed side's normal and the direction to the camera,
   * from -1 to 1; 1 faces the camera squarely.
   *
   * @minimum -1
   * @maximum 1
   */
  facing: number;

  /** Projected extent of the rectangle's bounding box, pixels. */
  pixels: IAutoMovieRenderSurfaceGraphicLegibility.IPixels;
}
/** The size, viewport and pixel measures of legibility. */
export namespace IAutoMovieRenderSurfaceGraphicLegibility {
  /** The surface rectangle read, metres. */
  export interface ISize {
    /** Along the reading frame's X. */
    width: number;

    /** Along the reading frame's Z. */
    depth: number;
  }

  /** The delivered frame's size, pixels. */
  export interface IViewport {
    /** Frame width. */
    width: number;

    /** Frame height. */
    height: number;
  }

  /** A projected extent in pixels. */
  export interface IPixels {
    /** Horizontal span. */
    width: number;

    /** Vertical span. */
    height: number;
  }
}
