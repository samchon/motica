import type { AutoMovieVector3Tuple } from "@automovie/interface";

import type { IHumanVisemeTongueContact } from "./IHumanVisemeTongueContact";

/** Tongue and roof points in the rest body's frame, in metres. */
export interface IHumanVisemeTongueLandmarks {
  points: Record<IHumanVisemeTongueContact["point"], AutoMovieVector3Tuple>;
  places: Record<IHumanVisemeTongueContact["place"], AutoMovieVector3Tuple>;
}
