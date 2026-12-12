import type { IAutoMovieRootSearch } from "@automovie/interface";

/** A root search's outcome and the value its readings carried. */
export interface IFoldedRootSearch<Carried> {
  search: IAutoMovieRootSearch.ILimitedResult;
  carried: Carried;
}
