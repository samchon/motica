import type {
  IAutoMoviePerformedShot,
  IAutoMovieStagedSet,
} from "@automovie/interface";


/** Existing successful performance and staged set for artifact identity assertions. */
export interface IFilmCameraClearanceArtifactInputs {
  /** The original accepted performed shot. */
  performed: IAutoMoviePerformedShot.IData;

  /** The same original resolved set. */
  clearStage: IAutoMovieStagedSet;
}
