import type {
  AutoMovieVector3Tuple,
  IAutoMovieGeometryError,
  IAutoMovieHumanWebCrests,
  IAutoMovieLoftSectionNative,
  IAutoMovieResult,
} from "@automovie/interface";

/** One end of a chain, with successive inward stations for its web tangent and jet. */
export interface IHumanWebSection {
  point: IAutoMovieLoftSectionNative.Reader<AutoMovieVector3Tuple>;
  tangent: (t: number) => IAutoMovieResult<IAutoMovieHumanWebCrests.ITangent, IAutoMovieGeometryError, null>;
  sample: IAutoMovieHumanWebCrests["sample"];
}
