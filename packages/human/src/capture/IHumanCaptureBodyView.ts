import type { AutoMovieVector3Tuple } from "@automovie/interface";

/** One camera direction of the whole-body comparison with MetaHuman. */
export interface IHumanCaptureBodyView {
  /** Short view identifier. */
  readonly name: string;

  /**
   * Unit direction from the framed point to the camera, in the capture scene,
   * where the figure faces +Z and its right side is at -X.
   */
  readonly direction: AutoMovieVector3Tuple;

  /** The camera's up vector for this view. */
  readonly up: AutoMovieVector3Tuple;
}
