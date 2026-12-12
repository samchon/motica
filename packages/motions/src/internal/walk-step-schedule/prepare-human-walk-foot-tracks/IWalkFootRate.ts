import type { IAutoMovieVector3 } from "@automovie/interface";

/** Both parts of a planted forefoot rocker's instantaneous release velocity. */
export interface IWalkFootRate {
  /** World ankle velocity in metres per second. */
  ankle: IAutoMovieVector3;

  /** Ankle plantarflexion and opposed toe flexion in degrees per second. */
  plantarflexion: number;
}
