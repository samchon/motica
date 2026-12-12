import type { IAutoMovieAngleRange, IAutoMovieVector3 } from "@automovie/interface";

import type { IQuadrupedLimbRange } from "./IQuadrupedLimbRange";
import type { IQuadrupedScapulaJoint } from "./IQuadrupedScapulaJoint";

/** Sagittal shoulder geometry at a selected body height and terminal fold. */
export interface IQuadrupedForeAttachment {
  /** The scapular pivot and its shoulder joint before height and turn. */
  joint: IQuadrupedScapulaJoint;
  /** The world-space target of the proximal solve after removing the digit. */
  target: IAutoMovieVector3;
  /** One rigid body's vertical translation, in metres. */
  height: number;
  /** The shoulder-to-target distance interval at the requested fold. */
  reach: IQuadrupedLimbRange;
  /** Numerical distance margin for admitted reach endpoints, in metres. */
  margin: number;
  /** The neutral shoulder-to-elbow vector, in the model frame. */
  upper: IAutoMovieVector3;
  /** The exact elbow-to-target length of the folded lower bars, in metres. */
  lowerLength: number;
  /** Allowed relative humeral flexion from rest, in degrees. */
  flexion: IAutoMovieAngleRange;
}
