import type { AutoMovieExpressionPreset } from "@automovie/interface";

import type { IHumanCaptureBodyView } from "./IHumanCaptureBodyView";

/** One frame of the face's expression matrix. */
export interface IHumanCaptureExpressionFrame {
  /** The morph target shown at weight one, or `null`. */
  readonly target: string | null;

  /** The expression preset shown at intensity one, or `null`. */
  readonly preset: AutoMovieExpressionPreset | null;

  /** The camera. */
  readonly view: IHumanCaptureBodyView;
}
