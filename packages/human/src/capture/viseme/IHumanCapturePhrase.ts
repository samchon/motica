import type { IAutoMovieHumanVisemeWeights } from "@automovie/interface";

/** Frame clock and coarticulated weights for the diagnostic line. */
export interface IHumanCapturePhrase {
  fps: number;
  frames: number;
  at(frame: number): IAutoMovieHumanVisemeWeights;
}
