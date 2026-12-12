import type { IAutoMovieMotionHumanPosture } from "@automovie/interface";

/** A held second's sample, retained for the action that shows it. */
export interface IHeldDisplay<Sample> {
  /** The held second. */
  readonly time: number;

  /** Its sample. */
  readonly sample: Sample;

  /** The held base when its quiet breathing keeps changing the projection. */
  readonly posture?: IAutoMovieMotionHumanPosture;
}
