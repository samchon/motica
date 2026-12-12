import type { IShowBakedHumanPose } from "./IShowBakedHumanPose";

/** A window bound to its performer and film clock. */
export interface IHumanPlaybackLayer {
  start: number;

  /** A completed prefix includes its last measured sample. */
  prefix: boolean;
  end: number;
  last: boolean;
  pose: IShowBakedHumanPose;
}
