import type { IAutoMovieCaptureAdmissionError } from "./IAutoMovieCaptureAdmissionError";
import type { IAutoMovieCaptureClockError } from "./IAutoMovieCaptureClockError";
import type { IAutoMovieCaptureObservationError } from "./IAutoMovieCaptureObservationError";
import type { IAutoMovieDeliveryDecodeError } from "./IAutoMovieDeliveryDecodeError";
import type { IAutoMovieFrameEdgeError } from "./IAutoMovieFrameEdgeError";
import type { IAutoMovieInspectionCameraRecordError } from "./IAutoMovieInspectionCameraRecordError";
import type { IAutoMovieInspectionViewError } from "./IAutoMovieInspectionViewError";
import type { IAutoMovieNearClipError } from "./IAutoMovieNearClipError";
import type { IAutoMovieNearSurfaceError } from "./IAutoMovieNearSurfaceError";
import type { IAutoMoviePlacedPixelsError } from "./IAutoMoviePlacedPixelsError";
import type { IAutoMovieRetainedFrameError } from "./IAutoMovieRetainedFrameError";
import type { IAutoMovieRetainedRootError } from "./IAutoMovieRetainedRootError";

/** Inspection failures, narrowed by kind and capture-record operation. */
export type IAutoMovieInspectionError =
  | IAutoMovieCaptureAdmissionError
  | IAutoMovieCaptureClockError
  | IAutoMovieCaptureObservationError
  | IAutoMovieDeliveryDecodeError
  | IAutoMovieFrameEdgeError
  | IAutoMovieInspectionCameraRecordError
  | IAutoMovieInspectionViewError
  | IAutoMovieNearClipError
  | IAutoMovieNearSurfaceError
  | IAutoMoviePlacedPixelsError
  | IAutoMovieRetainedFrameError
  | IAutoMovieRetainedRootError;
