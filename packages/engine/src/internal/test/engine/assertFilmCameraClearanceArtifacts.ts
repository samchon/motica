import assert from "node:assert/strict";
import type {
  IAutoMovieCamera,
  IAutoMovieCameraClearanceReport,
  IAutoMovieConstraintError,
  IAutoMovieMotion,
} from "@automovie/interface";

import { AutoMovieEngineProductionValidation } from "../../../index";
import type {
  IFilmCameraClearanceArtifactInputs,
} from "./IFilmCameraClearanceArtifactInputs";


/** Run the original carried report identity and fixed clock assertions. */
export function assertFilmCameraClearanceArtifacts(
  input: IFilmCameraClearanceArtifactInputs,
): void {
  const { performed, clearStage }: IFilmCameraClearanceArtifactInputs = input;
  const acceptedReport: IAutoMovieCameraClearanceReport =
    performed.shot.cameraClearance![0]!;
  const motionIds: Set<string> = new Set(
    Object.values(performed.motions).map(
      (motion: IAutoMovieMotion): string => motion.id,
    ),
  );
  const missingAcceptedReport: ReturnType<typeof AutoMovieEngineProductionValidation.validateShotArtifact> =
    AutoMovieEngineProductionValidation.validateShotArtifact(
      { ...performed.shot, cameraClearance: undefined },
      clearStage.scene,
      motionIds,
    );
  const emptyAcceptedReports: ReturnType<typeof AutoMovieEngineProductionValidation.validateShotArtifact> =
    AutoMovieEngineProductionValidation.validateShotArtifact(
      { ...performed.shot, cameraClearance: [] },
      clearStage.scene,
      motionIds,
    );
  const plainResolvedCamera: IAutoMovieCamera = {
    ...clearStage.scene.cameras[0]!,
    clearance: undefined,
  };
  const undeclaredReport: ReturnType<typeof AutoMovieEngineProductionValidation.validateShotArtifact> =
    AutoMovieEngineProductionValidation.validateShotArtifact(
      performed.shot,
      { ...clearStage.scene, cameras: [plainResolvedCamera] },
      motionIds,
    );
  assert.ok([missingAcceptedReport, emptyAcceptedReports, undeclaredReport].every(
      (result: ReturnType<typeof AutoMovieEngineProductionValidation.validateShotArtifact>): boolean =>
        result.success === false &&
        result.errors.some(
          (item: IAutoMovieConstraintError): boolean =>
            item.path === "$input.cameraClearance",
        ),
    ), "artifact validation requires one report for exactly each declared delivery");
  const wrongIntervalCount: ReturnType<typeof AutoMovieEngineProductionValidation.validateShotArtifact> =
    AutoMovieEngineProductionValidation.validateShotArtifact(
      {
        ...performed.shot,
        cameraClearance: [
          {
            ...acceptedReport,
            intervals:
              Math.ceil(performed.shot.duration * acceptedReport.sampleRate) -
              1,
          },
        ],
      },
      clearStage.scene,
      motionIds,
    );
  const unsafeIntervalClock: ReturnType<typeof AutoMovieEngineProductionValidation.validateShotArtifact> =
    AutoMovieEngineProductionValidation.validateShotArtifact(
      {
        ...performed.shot,
        cameraClearance: [
          { ...acceptedReport, sampleRate: Number.MAX_VALUE, intervals: 0 },
        ],
      },
      clearStage.scene,
      motionIds,
    );
  const forgedHugeIntervals: ReturnType<typeof AutoMovieEngineProductionValidation.validateShotArtifact> =
    AutoMovieEngineProductionValidation.validateShotArtifact(
      {
        ...performed.shot,
        cameraClearance: [
          { ...acceptedReport, intervals: Number.MAX_SAFE_INTEGER },
        ],
      },
      clearStage.scene,
      motionIds,
    );
  const additionalBoundaryReport: ReturnType<typeof AutoMovieEngineProductionValidation.validateShotArtifact> =
    AutoMovieEngineProductionValidation.validateShotArtifact(
      {
        ...performed.shot,
        cameraClearance: [
          {
            ...acceptedReport,
            sampleTimes: [
              acceptedReport.sampleTimes[0]!,
              (acceptedReport.sampleTimes[0]! +
                acceptedReport.sampleTimes[1]!) /
                2,
              ...acceptedReport.sampleTimes.slice(1),
            ],
            intervals: acceptedReport.intervals + 1,
          },
        ],
      },
      clearStage.scene,
      motionIds,
    );
  const missingBaseInstant: ReturnType<typeof AutoMovieEngineProductionValidation.validateShotArtifact> =
    AutoMovieEngineProductionValidation.validateShotArtifact(
      {
        ...performed.shot,
        cameraClearance: [
          {
            ...acceptedReport,
            sampleTimes: acceptedReport.sampleTimes.map(
              (time: number, index: number): number =>
                time === 1 / acceptedReport.sampleRate
                  ? (acceptedReport.sampleTimes[index - 1]! + time) / 2
                  : time,
            ),
          },
        ],
      },
      clearStage.scene,
      motionIds,
    );
  assert.ok(wrongIntervalCount.success === false &&
      wrongIntervalCount.errors.some(
        (item: IAutoMovieConstraintError): boolean =>
          item.path === "$input.cameraClearance[0].intervals",
      ) &&
      unsafeIntervalClock.success === false &&
      unsafeIntervalClock.errors.some(
        (item: IAutoMovieConstraintError): boolean =>
          item.path === "$input.cameraClearance[0].sampleRate",
      ) &&
      forgedHugeIntervals.success === false &&
      forgedHugeIntervals.errors.some(
        (item: IAutoMovieConstraintError): boolean =>
          item.path === "$input.cameraClearance[0].intervals",
      ) &&
      additionalBoundaryReport.success === true &&
      missingBaseInstant.success === false &&
      missingBaseInstant.errors.some(
        (item: IAutoMovieConstraintError): boolean =>
          item.path === "$input.cameraClearance[0].sampleTimes",
      ), "artifact intervals cover the safe base clock and may retain causal keys");
}
