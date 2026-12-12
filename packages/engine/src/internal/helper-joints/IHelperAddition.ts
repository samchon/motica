import type {
  AutoMovieClinicalAxis,
  IAutoMovieVector3,
} from "@automovie/interface";

/** What follows and drivers add to one helper's pose, reused across reads. */
export interface IHelperAddition {
  /** Whether an angle was added. */
  turned: boolean;

  /** The added angles, degrees. */
  angles: Record<AutoMovieClinicalAxis, number>;

  /** Whether a slide was added. */
  slid: boolean;

  /** The added slide, metres. */
  slide: IAutoMovieVector3;

  /** Whether a scale was added. */
  scaled: boolean;

  /** The sum of the added scales' departures from one. */
  scale: IAutoMovieVector3;
}
