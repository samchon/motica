import type {
  IAutoMovieFrameEdgeError,
  IAutoMovieNearClipError,
  IAutoMovieNearSurfaceError,
  IAutoMoviePlacedPixelsError,
  IAutoMovieResult,
} from "@automovie/interface";

/** The concrete error of each camera measurement. */
interface IMeasurementErrorByKind {
  "near-clip": IAutoMovieNearClipError;
  "near-surface": IAutoMovieNearSurfaceError;
  "frame-edge": IAutoMovieFrameEdgeError;
  "placed-pixels": IAutoMoviePlacedPixelsError;
}

/** Describe a camera measurement the current frame could not supply. */
export function refuseCameraMeasurement<
  Kind extends keyof IMeasurementErrorByKind,
>(
  kind: Kind,
  cause: IMeasurementErrorByKind[Kind]["cause"],
  path: string,
  value: unknown,
  reason: string,
  fix: string,
): IAutoMovieResult.IFailure<null, IMeasurementErrorByKind[Kind]> {
  return {
    success: false,
    value: null,
    errors: [{
      domain: "inspection",
      kind,
      severity: "error",
      cause,
      path,
      value,
      expected: "A complete measurement of the delivered frame",
      reason,
      fix,
    } as IMeasurementErrorByKind[Kind]],
  };
}
