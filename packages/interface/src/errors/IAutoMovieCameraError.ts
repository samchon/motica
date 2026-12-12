import type { IAutoMovieInspectionDiagnostics } from "../render/IAutoMovieInspectionDiagnostics";
import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";

/** A measured visibility or framing finding in a film shot. */
export interface IAutoMovieCameraError
  extends IAutoMovieErrorBase<"camera", "occlusion" | "clipped" | "scale"> {
  /** Shot whose camera was sampled. */
  readonly shot: string;

  /** Path of the occluding drawable, when a witness identifies one. */
  readonly blocker?: string;

  /**
   * Fraction of visibility witnesses blocked, in [0, 1].
   *
   * @minimum 0
   * @maximum 1
   */
  readonly occludedShare?: number;

  /** First and last affected sample seconds on the film clock. */
  readonly span?: IAutoMovieInspectionDiagnostics.IInterval;

  /** Projected bounds in normalized device coordinates. */
  readonly screenBox?: IAutoMovieCameraError.IScreenBox;
}

/** Screen geometry used by camera findings. */
export namespace IAutoMovieCameraError {
  /** Bounds relative to the viewport, where each visible axis spans [-1, 1]. */
  export interface IScreenBox {
    readonly minX: number;
    readonly minY: number;
    readonly maxX: number;
    readonly maxY: number;
  }
}
