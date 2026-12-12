import type { IAutoMovieActingRhythmError } from "./IAutoMovieActingRhythmError";
import type { IAutoMovieArchetypeError } from "./IAutoMovieArchetypeError";
import type { IAutoMovieAuthoringDiagnostic } from "./IAutoMovieAuthoringDiagnostic";
import type { IAutoMovieCameraError } from "./IAutoMovieCameraError";
import type { IAutoMovieCollisionError } from "./IAutoMovieCollisionError";
import type { IAutoMovieConstraintError } from "./IAutoMovieConstraintError";
import type { IAutoMovieGeometryError } from "./IAutoMovieGeometryError";
import type { IAutoMovieInspectionError } from "./IAutoMovieInspectionError";
import type { IAutoMovieMotionError } from "./IAutoMovieMotionError";
import type { IAutoMoviePhysicalCoupledTargetError } from "./IAutoMoviePhysicalCoupledTargetError";
import type { IAutoMoviePhysicalPlaybackError } from "./IAutoMoviePhysicalPlaybackError";
import type { IAutoMoviePhysicalSimulationError } from "./IAutoMoviePhysicalSimulationError";
import type { IAutoMovieRecoveryError } from "./IAutoMovieRecoveryError";
import type { IAutoMovieRouteError } from "./IAutoMovieRouteError";
import type { IAutoMovieScheduleCallbackError } from "./IAutoMovieScheduleCallbackError";
import type { IAutoMovieScheduleError } from "./IAutoMovieScheduleError";
import type { IAutoMovieSemanticMaskError } from "./IAutoMovieSemanticMaskError";
import type { IAutoMovieTrajectoryIntegrationError } from "./IAutoMovieTrajectoryIntegrationError";
import type { IAutoMovieVideoEncodingError } from "./IAutoMovieVideoEncodingError";

/** SDK findings, discriminated by the producer's domain. */
export type IAutoMovieError =
  | IAutoMovieActingRhythmError
  | IAutoMovieArchetypeError
  | IAutoMovieAuthoringDiagnostic
  | IAutoMovieCameraError
  | IAutoMovieCollisionError
  | IAutoMovieConstraintError
  | IAutoMovieGeometryError
  | IAutoMovieInspectionError
  | IAutoMovieMotionError
  | IAutoMoviePhysicalCoupledTargetError
  | IAutoMoviePhysicalPlaybackError
  | IAutoMoviePhysicalSimulationError
  | IAutoMovieRecoveryError
  | IAutoMovieRouteError
  | IAutoMovieScheduleCallbackError
  | IAutoMovieScheduleError
  | IAutoMovieSemanticMaskError
  | IAutoMovieTrajectoryIntegrationError
  | IAutoMovieVideoEncodingError;

export namespace IAutoMovieError {
  /** Domains of SDK findings. */
  export type Domain = IAutoMovieError["domain"];

  /** SDK findings keyed by their domain. */
  export type Mapper = { [ErrorT in IAutoMovieError as ErrorT["domain"]]: ErrorT };
}
