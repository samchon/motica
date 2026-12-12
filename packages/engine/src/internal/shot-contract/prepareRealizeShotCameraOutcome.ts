import type {
  IAutoMovieAuthoringDiagnostic,
  IAutoMovieCamera,
  IAutoMovieDeliveryCrop,
  IAutoMovieDeliveryCropNdc,
  IAutoMovieRealizeShotContractProps,
  IAutoMovieResolvedCamera,
  IAutoMovieResult,
  IAutoMovieShotContractSubjectReader,
  IAutoMovieSubjectBox,
} from "@automovie/interface";

import { AutoMovieEngineCameraClearance } from "../../film/AutoMovieEngineCameraClearance";
import { AutoMovieEngineProjection } from "../../film/AutoMovieEngineProjection";
import { prepareResolveCameraAt } from "../camera-moves/prepareResolveCameraAt";
import { DeliveryCropInputError } from "../camera-projection/DeliveryCropInputError";
import { projectFrustumBox } from "../camera-projection/projectFrustumBox";
import type { ICameraOutcome } from "./ICameraOutcome";
import type { IShotCameraOutcomeInput } from "./IShotCameraOutcomeInput";
import { prepareShotClip } from "./prepareShotClip";
import { shotContractDiagnostic } from "./shotContractDiagnostic";

/**
 * Prepare the camera, then grade its required subjects at a shot second.
 *
 * Counts the subjects that resolve to a placement and the boxes the frustum
 * holds, and grades the clip-plane depth precision over the depths those boxes
 * span. Without a live camera or a raster every sample fails with a
 * not-a-number depth report. A moving camera records the placement it measured
 * as a copy that never aliases the staged vectors.
 */
export function prepareRealizeShotCameraOutcome(
  input: IShotCameraOutcomeInput,
  prepareSubjects: () => ReturnType<IAutoMovieShotContractSubjectReader["prepareCameraSubjects"]>,
): (t: number) => IAutoMovieResult<ICameraOutcome, IAutoMovieAuthoringDiagnostic> {
  const required: readonly string[] = input.requiredSubjects;
  const camera: IAutoMovieCamera | undefined = input.cameras.find(
    (candidate: IAutoMovieCamera): boolean => candidate.id === input.camera,
  );
  const frameFormat: IAutoMovieRealizeShotContractProps["frameFormat"] =
    input.frameFormat;
  function unmeasured(t: number): ICameraOutcome {
    return {
      time: t,
      depthPrecision: AutoMovieEngineCameraClearance.evaluateAutoMovieCameraDepthPrecision({
        camera: input.camera,
        time: t,
        near: null,
        far: null,
        requiredNear: null,
        requiredFar: null,
        constraint: null,
      }),
      requiredSubjects: required.length,
      resolvedSubjects: 0,
      readableSubjects: 0,
      passed: false,
    };
  }
  if (camera === undefined || frameFormat === undefined) {
    const errors: IAutoMovieAuthoringDiagnostic[] = [];
    if (camera === undefined)
      errors.push(shotContractDiagnostic({
        kind: "type",
        path: "$shot.compiled.shot.camera",
        value: input.camera,
        location: { subject: input.camera },
        expected: "The scene contains the shot's selected camera.",
        reason: `camera "${input.camera}" is absent`,
        fix: "Stage the selected camera or reference an existing camera.",
      }));
    if (frameFormat === undefined)
      errors.push(shotContractDiagnostic({
        kind: "type",
        path: "$shot.frameFormat",
        value: frameFormat,
        expected: "The shot supplies a raster for the camera grade.",
        reason: "The shot has no frame format.",
        fix: "Supply the shot's frame format.",
      }));
    return (t) => ({ success: false, value: unmeasured(t), errors });
  }
  const resolveCamera = prepareShotClip(
    () => prepareResolveCameraAt(
      camera.transform,
      input.cameraMotion,
      camera.id,
      "$shot.compiled.shot.cameraMotion",
    ),
    {
      location: { subject: camera.id },
      expected: "The moving camera's clip has sampleable channels.",
      fix: "Correct the camera motion clip and track named by the finding.",
    },
  );
  if (!resolveCamera.success)
    return (t) => ({ ...resolveCamera, value: unmeasured(t) });
  const halfY: number = Math.tan((camera.fovY * Math.PI) / 360);
  const aspect: number = frameFormat.width / frameFormat.height;
  let crop: IAutoMovieResult<IAutoMovieDeliveryCropNdc, IAutoMovieAuthoringDiagnostic, null> | undefined;
  const sampleSubjects = prepareSubjects();
  return (t) => {
    const resolved: IAutoMovieResolvedCamera = resolveCamera.value(t);
    const errors: IAutoMovieAuthoringDiagnostic[] = [];
    const warnings: IAutoMovieAuthoringDiagnostic[] = [];
    let resolvedSubjects: number = 0;
    let readableSubjects: number = 0;
    let boxedSubjects: number = 0;
    let requiredNear: number = Number.POSITIVE_INFINITY;
    let requiredFar: number = Number.NEGATIVE_INFINITY;
    function readDepth(depth: number): void {
      requiredNear = Math.min(requiredNear, depth);
      requiredFar = Math.max(requiredFar, depth);
    }
    for (const subject of sampleSubjects(t)) {
      warnings.push(...(subject.warnings ?? []));
      if (!subject.success) {
        if (subject.value === null) errors.push(...subject.errors);
        else {
          ++resolvedSubjects;
          const point = subject.value;
          errors.push(...subject.errors.map((finding) => ({
            ...finding,
            location: { ...finding.location, point },
          })));
        }
        continue;
      }
      // A node subject is boxed through its orientation as well as its root,
      // because a yawed element fills a different world box than the same
      // geometry facing down an axis, and the solve framed it the same way.
      ++resolvedSubjects;
      ++boxedSubjects;
      const box: IAutoMovieSubjectBox = subject.value;
      const delivered = (crop ??= prepareCrop(frameFormat.crop));
      if (!delivered.success) continue;
      if (
        projectFrustumBox(
          {
            camera: resolved,
            min: box.min,
            max: box.max,
            near: camera.near,
            far: camera.far,
            halfY,
            aspect,
          },
          delivered.value,
          readDepth,
        )
      )
        ++readableSubjects;
    }
    if (boxedSubjects > 0 && crop !== undefined && !crop.success)
      errors.push(...crop.errors);
    const depthPrecision: ICameraOutcome["depthPrecision"] =
    AutoMovieEngineCameraClearance.evaluateAutoMovieCameraDepthPrecision({
      camera: camera.id,
      time: t,
      near: camera.near,
      far: camera.far,
      requiredNear: resolvedSubjects === 0 ? null : requiredNear,
      requiredFar: resolvedSubjects === 0 ? null : requiredFar,
      constraint: camera.depthPrecision,
    });
    const value: ICameraOutcome = {
      time: t,
      ...(input.cameraMotion === null
        ? {}
        : {
            placement: {
              position: { ...resolved.position },
              rotation: { ...resolved.rotation },
            },
          }),
      depthPrecision,
      requiredSubjects: required.length,
      resolvedSubjects,
      readableSubjects,
      passed:
        resolvedSubjects === required.length &&
        readableSubjects === required.length &&
        depthPrecision.passed,
    };
    return errors.length === 0
      ? { success: true, value, ...(warnings.length > 0 ? { warnings } : {}) }
      : { success: false, value, errors, ...(warnings.length > 0 ? { warnings } : {}) };
  };
}

function prepareCrop(
  crop: IAutoMovieDeliveryCrop | undefined,
): IAutoMovieResult<IAutoMovieDeliveryCropNdc, IAutoMovieAuthoringDiagnostic, null> {
  try {
    return { success: true, value: AutoMovieEngineProjection.deliveryCropNdc(crop) };
  } catch (error) {
    if (!(error instanceof DeliveryCropInputError)) throw error;
    return {
      success: false,
      value: null,
      errors: [shotContractDiagnostic({
        kind: "range",
        path: "$shot.frameFormat.crop",
        value: crop,
        expected: "The crop has ordered edges in the delivery raster.",
        reason: error.message,
        fix: "Correct the crop edges in the frame format.",
      })],
    };
  }
}
