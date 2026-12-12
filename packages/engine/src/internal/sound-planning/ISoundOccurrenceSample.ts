import type {
  IAutoMovieProductionSoundEvent,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * A sound occurrence sampled at its shot-local second: the fields of a sound
 * event that do not depend on where the film plays it.
 */
export interface ISoundOccurrenceSample {
  /** The source mass's centroid in the shot's world. */
  emitter: IAutoMovieVector3;

  /** The shot camera's position at the occurrence. */
  listener: IAutoMovieVector3;

  /** Distance from the listener to the centroid, in metres. */
  distanceMeters: number;

  /** The source's member count. */
  memberCount: number;

  /** Root-mean-square radius of the source about its centroid, in metres. */
  spreadRadiusMeters: number;

  /**
   * Root-mean-square distance from the listener to the source's members, in
   * metres, which serves the pan, the attenuation and the propagation.
   */
  rmsDistanceMeters: number;

  /** Square root of the member count. */
  densityGain: number;

  /**
   * Camera-relative pan in `[-1, 1]`, from left to right.
   *
   * @minimum -1
   * @maximum 1
   */
  pan: number;

  /** Level at the root-mean-square distance. */
  attenuation: number;

  /** What struck what, for a contact. */
  contact?: IAutoMovieProductionSoundEvent.IContact;
}
