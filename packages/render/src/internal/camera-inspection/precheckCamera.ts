import type {
  IAutoMovieCameraError,
  IAutoMovieCameraInspection,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import type { ICameraRayScene } from "./ICameraRayScene";
import type { ICameraThreeRuntime } from "./ICameraThreeRuntime";
import type { IPreparedCameraSubject } from "./IPreparedCameraSubject";
import { STOCK_CAMERA_THREE } from "./STOCK_CAMERA_THREE";
import { groupCameraOcclusions } from "./groupCameraOcclusions";
import { observeCameraSubject } from "./observeCameraSubject";
import { prepareCameraRayScene } from "./prepareCameraRayScene";

/** Sample the film clock and collect camera findings without a renderer. */
export async function precheckCamera(
  props: AutoMovieRenderInspectionCamera.IPrecheckOptions & {
    shots: readonly AutoMovieRenderInspectionCamera.IPrecheckShot[];
  },
): Promise<IAutoMovieResult<AutoMovieRenderInspectionCamera.IPrecheckReport, IAutoMovieCameraError>> {
  const rate: number = props.rate ?? 2;
  const triangleBudget: number = props.triangleBudget ?? Number.MAX_SAFE_INTEGER;
  if (rate <= 0 || triangleBudget <= 0)
    throw new RangeError("Camera sampling rate and triangle budget must be positive");
  const observations: AutoMovieRenderInspectionCamera.IPrecheckObservation[] = [];
  const errors: IAutoMovieCameraError[] = [];
  const warnings: IAutoMovieCameraError[] = [];
  // Separately installed copies have distinct stock methods and constructors.
  const peer: ICameraThreeRuntime | undefined = props.three;
  const three: readonly ICameraThreeRuntime[] = peer === undefined || STOCK_CAMERA_THREE.some(
    (runtime: ICameraThreeRuntime): boolean => runtime.Mesh === peer.Mesh,
  ) ? STOCK_CAMERA_THREE : [...STOCK_CAMERA_THREE, peer];
  for (const shot of props.shots) {
    const shotErrors: IAutoMovieCameraError[] = [];
    const unmeasured: Map<string, IAutoMovieCameraError> = new Map();
    const measured: Set<string> = new Set();
    let absent: IAutoMovieCameraError | undefined;
    const count: number = Math.ceil((shot.to - shot.from) * rate);
    if (shot.from < 0 || count < 1 || !Number.isSafeInteger(count))
      throw new RangeError(`Camera pre-check cannot sample the interval of ${shot.id}`);
    for (let i: number = 0; i < count; ++i) {
      const filmTime: number = shot.from + i / rate;
      if (filmTime >= shot.to) break;
      const { scene, camera, targets }: AutoMovieRenderInspectionCamera.IPrecheckSample =
        await shot.sample(filmTime);
      if (targets.length === 0) {
        const finding: IAutoMovieCameraError = {
          domain: "camera", kind: "occlusion", severity: "warning", shot: shot.id,
          path: shot.id, value: 0, expected: "One or more declared focus targets",
          reason: `No target was available for this camera sample in ${shot.id}`,
          fix: "Supply the active camera targets through the film's inspectionCamera reader",
          location: { filmTime },
        };
        absent ??= finding;
        warnings.push(finding);
        continue;
      }
      scene.updateMatrixWorld();
      camera.updateWorldMatrix(true, false);
      const cameraScene: ICameraRayScene = prepareCameraRayScene(scene, camera, three);
      for (const requirement of targets) {
        const prepared: IPreparedCameraSubject = { readScreenBox: true, worldCurrent: true, three, cameraScene };
        const result: IAutoMovieCameraInspection.IResult = observeCameraSubject(
          { scene, camera, triangleBudget, ...requirement }, prepared,
        );
        const subject: string = requirement.path;
        const screenBox: IAutoMovieCameraError.IScreenBox | undefined = prepared.screenBox;
        const screen: Pick<IAutoMovieCameraError, "screenBox"> = screenBox === undefined ? {} : { screenBox };
        observations.push({ shot: shot.id, subject, filmTime, result, ...screen });
        if (result.occlusion.status === "witnesses" || result.occlusion.status === "not-applicable")
          measured.add(subject);
        if (result.occlusion.status === "witnesses") {
          const { blocked, clear, uncertain, blocker, blockerPath }: IAutoMovieCameraInspection.IWitnesses = result.occlusion.samples;
          if (blocked !== 0) {
            const sampled: number = blocked + clear + (uncertain ?? 0);
            const share: number = blocked / sampled;
            const allowed: number = requirement.maxOcclusionRatio ?? 0.5;
            // A sparse witness is actionable, and exact delivery pixels remain
            // the authority for the authored visibility limit.
            if (share > allowed)
              shotErrors.push({
                domain: "camera", kind: "occlusion", severity: "error",
                shot: shot.id, path: subject, value: share, expected: `At most ${allowed} blocked`,
                reason: `In ${shot.id}, ${blocked} of ${sampled} visibility witnesses meet a blocker${blockerPath ? ` such as ${blockerPath}` : ""}`,
                fix: "Move the camera or the blocking geometry to keep the subject visible",
                location: { subject, filmTime, ...(blocker === undefined ? {} : { point: blocker }) },
                ...(blockerPath === undefined ? {} : { blocker: blockerPath }),
                occludedShare: share, ...screen,
              });
          }
          if (uncertain !== undefined)
            warnings.push({
              domain: "camera", kind: "occlusion", severity: "warning", shot: shot.id,
              path: subject, value: uncertain, expected: "Known depth order for every subject ray",
              reason: `In ${shot.id}, ${uncertain} subject rays leave an intervening surface unmeasured`,
              fix: "Verify the rendered camera view against the unmeasured geometry",
              location: { subject, filmTime }, ...screen,
            });
        } else if (result.occlusion.status === "unmeasured") {
          const finding: IAutoMovieCameraError = {
            domain: "camera", kind: "occlusion", severity: "warning", shot: shot.id,
            path: subject, value: result.occlusion.status, expected: "Visibility witnesses from the CPU check",
            reason: `In ${shot.id}, the CPU check could not measure the target or its occlusion`,
            fix: "Inspect the subject path and verify the delivery pixels if the view is supported only by the renderer",
            location: { subject, filmTime }, ...screen,
          };
          if (!unmeasured.has(subject)) unmeasured.set(subject, finding);
          warnings.push(finding);
        }
        if (result.framing !== "possible" && result.framing !== "unavailable")
          warnings.push({
            domain: "camera", kind: "clipped", severity: "warning", shot: shot.id,
            path: subject, value: result.framing, expected: "Visible bounds within the delivery frame",
            reason: `In ${shot.id}, the projected bounds reach beyond the camera frame or clipping planes${screenBox === undefined ? "" : ` at ${JSON.stringify(screenBox)}`}`,
            fix: "Review the camera framing and the subject's intended headroom",
            location: { subject, filmTime }, ...screen,
          });
        if (result.framing === "possible" && screenBox !== undefined) {
          const margin: number = requirement.minScreenMargin ?? 0;
          if (!(margin >= 0 && margin <= 0.5))
            throw new RangeError(`Camera margin for ${subject} must be a frame fraction in [0, 0.5]`);
          const inset: number = (1 - Math.max(
            Math.abs(screenBox.minX), Math.abs(screenBox.maxX),
            Math.abs(screenBox.minY), Math.abs(screenBox.maxY),
          )) / 2;
          if (inset <= 0 || inset < margin)
            warnings.push({
              domain: "camera", kind: "clipped", severity: "warning", shot: shot.id,
              path: subject, value: inset,
              expected: margin === 0 ? "Clearance from every frame edge" : `A frame margin of at least ${margin}`,
              reason: `In ${shot.id}, the projected subject has insufficient clearance from a frame edge at ${JSON.stringify(screenBox)}`,
              fix: "Review the camera framing and the subject's intended headroom",
              location: { subject, filmTime }, ...screen,
            });
          const height: number = (screenBox.maxY - screenBox.minY) / 2;
          if (requirement.minScreenHeight !== undefined && height < requirement.minScreenHeight)
            warnings.push({
              domain: "camera", kind: "scale", severity: "warning", shot: shot.id,
              path: subject, value: height,
              expected: `At least ${requirement.minScreenHeight} times the frame height`,
              reason: `In ${shot.id}, the projected subject is smaller than the authored shot scale at ${JSON.stringify(screenBox)}`,
              fix: "Reframe closer or change the shot's required scale",
              location: { subject, filmTime }, ...screen,
            });
        }
      }
    }
    errors.push(...groupCameraOcclusions(shotErrors, shot.from, rate));
    if (measured.size === 0 && unmeasured.size === 0 && absent !== undefined)
      errors.push({ ...absent, severity: "error", reason: `No camera target could be found for ${shot.id}` });
    for (const [subject, finding] of unmeasured)
      if (!measured.has(subject))
        errors.push({
          ...finding, severity: "error",
          reason: `No camera sample could grade visibility for ${subject} in ${shot.id}`,
        });
  }
  const value: AutoMovieRenderInspectionCamera.IPrecheckReport = { observations };
  return errors.length === 0 ? { success: true, value, warnings } : { success: false, value, errors, warnings };
}
