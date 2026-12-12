import type { AutoMovieViseme } from "@automovie/interface";

import type { IHumanCaptureBodyView } from "../IHumanCaptureBodyView";

/** One isolated mouth pose and its camera. */
export interface IHumanVisemeStill {
  viseme: AutoMovieViseme;
  view: IHumanCaptureBodyView;
}
