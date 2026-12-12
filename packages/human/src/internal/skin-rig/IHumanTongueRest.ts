import type { IAutoMovieHumanOralAnatomy } from "@automovie/interface";

/** Cold inputs shared by tongue reconstruction and the consonant bake. */
export interface IHumanTongueRest {
  mouth: IAutoMovieHumanOralAnatomy;

  /** Distance from the floor to the dorsum at rest, in metres. */
  thickness: number;
}
