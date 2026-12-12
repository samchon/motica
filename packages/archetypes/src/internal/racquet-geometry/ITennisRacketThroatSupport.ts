import type { IAutoMovieProfilePoint } from "@automovie/interface";

/** The centreline and midsection width of the solid arm beside the throat. */
export interface ITennisRacketThroatSupport {
  from: IAutoMovieProfilePoint;
  to: IAutoMovieProfilePoint;
  width: number;
}
