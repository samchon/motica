import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanHeadNeckCurves,
  IAutoMovieHumanHeadNeckLayout,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanHeadLandmarksAtTragion } from "../head-landmarks/humanHeadLandmarksAtTragion";
import { humanHeadNeckCurvesDefine } from "../head-neck-curves/humanHeadNeckCurvesDefine";

/** Resolve placement and the normal original without requesting the separate base constraint. */
export function humanHeadNeckLayoutDefine(
  input: IAutoMovieHumanHeadLayout,
  bottom: number | undefined,
  spacing: number,
  tragion?: number,
): IAutoMovieResult<IAutoMovieHumanHeadNeckLayout.IOutput, IAutoMovieGeometryError> {
  const started: number = performance.now();
  const placed: IAutoMovieHumanHeadLayout =
    tragion === undefined ? input : humanHeadLandmarksAtTragion(input, tragion);
  const placementDone: number = performance.now();
  const neckWork: IAutoMovieHumanHeadNeckCurves.IWork = {
    normalSection: 0,
    normalAdmission: 0,
    normalMetric: 0,
    normalTrials: 0,
    baseSolve: 0,
    baseMeasurements: 0,
    baseFixedQueries: 0,
    baseRadiusQueries: 0,
    baseAffineEvaluations: 0,
    baseNativeEvaluations: 0,
    baseNativeReused: 0,
  };
  const authored =
    placed.neck.base === undefined
      ? null
      : humanHeadNeckCurvesDefine(
          {
            neck: placed.neck,
            base: placed.neck.base,
            bottom: bottom ?? placed.y0,
            menton: placed.menton,
            cranialCentre: placed.centre,
            tragion: placed.landmarks.tragion[1],
            crown: placed.vertex,
            spacing,
          },
          neckWork,
        );
  const value: IAutoMovieHumanHeadNeckLayout.IOutput = {
    layout: placed,
    definition: authored?.value ?? null,
    milliseconds: {
      placement: placementDone - started,
      neckOriginal: performance.now() - placementDone,
      neckWork: placed.neck.base === undefined ? null : neckWork,
    },
  };
  return authored?.success === false
    ? { ...authored, value }
    : { success: true, value };
}
