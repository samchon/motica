import type { IAutoMovieMesh } from "@automovie/interface";

import type { ITennisRacketThroatSupport } from "./ITennisRacketThroatSupport";

export interface ITennisRacketHeadResult {
  rim: IAutoMovieMesh;
  strings: IAutoMovieMesh;
  /** Centerline and midsection width of the left solid arm beside the throat opening. */
  support?: ITennisRacketThroatSupport;
}
