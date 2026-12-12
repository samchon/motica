import type {
  AutoMovieHumanSide,
  IAutoMovieVector3,
} from "@automovie/interface";

/** A short overarm sports-ball delivery with one forward stride. */
export interface IStrideSportBallThrow {
  /** The throwing hand, already holding the ball on its own. */
  side: AutoMovieHumanSide;
  /** A rigid portable sphere that flies without drag. */
  ball: string;
  /** How far the opposite foot advances along the entry heading, in metres. */
  stride: number;
  /** Where the ball's centre passes, in world metres ahead of the release. */
  target: IAutoMovieVector3;
  /**
   * Positive speed in world metres per second at the release.
   *
   * @exclusiveMinimum 0
   */
  speed: number;
}
